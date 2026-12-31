import os
from datetime import datetime, date
from decimal import Decimal
from django.apps import apps
from django.core.paginator import Paginator
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.db.migrations.recorder import MigrationRecorder
from django.db.models import CharField, Q, TextField
from django.forms.models import model_to_dict
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsAdminRole
from .models import DatabaseAuditLog

PROJECT_APPS = {'accounts', 'restaurants', 'products', 'orders', 'payments', 'delivery', 'analytics'}
SENSITIVE_FIELDS = {'password'}


def get_project_model_map():
    mapping = {}
    for model in apps.get_models():
        if model._meta.app_label in PROJECT_APPS:
            mapping[model._meta.db_table] = model
    return mapping


def get_db_health_payload():
    db_conf = connection.settings_dict
    engine_raw = db_conf.get('ENGINE', '')
    engine_name = 'MySQL' if 'mysql' in engine_raw else 'SQLite' if 'sqlite' in engine_raw else engine_raw
    db_name = str(db_conf.get('NAME', ''))
    if engine_name == 'SQLite':
        db_name = os.path.basename(db_name)

    connected = False
    error_msg = None
    try:
        connection.ensure_connection()
        connected = True
    except Exception as exc:
        error_msg = str(exc)

    applied_count = 0
    pending_count = 0
    last_migration = None
    if connected:
        try:
            executor = MigrationExecutor(connection)
            targets = executor.loader.graph.leaf_nodes()
            pending_count = len(executor.migration_plan(targets))
            qs = MigrationRecorder.Migration.objects.all().order_by('-applied')
            applied_count = qs.count()
            first = qs.first()
            if first:
                last_migration = f"{first.app}.{first.name}"
        except Exception:
            pass

    return {
        'status': 'ok' if connected else 'error',
        'database_connected': connected,
        'engine': engine_name,
        'database_name': db_name,
        'applied_migrations': applied_count,
        'pending_migrations': pending_count,
        'migration_status': 'up_to_date' if pending_count == 0 else f'{pending_count} pending',
        'last_migration': last_migration,
        'error': error_msg,
    }


def serialize_value(val):
    if isinstance(val, (datetime, date)):
        return val.isoformat()
    if isinstance(val, Decimal):
        return str(val)
    return val


def serialize_instance(obj):
    data = {}
    for field in obj._meta.concrete_fields:
        if field.name in SENSITIVE_FIELDS:
            continue
        raw = getattr(obj, field.attname)
        data[field.name] = serialize_value(raw)
    return data


class PublicHealthView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        payload = get_db_health_payload()
        code = status.HTTP_200_OK if payload['database_connected'] else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(payload, status=code)


class DatabaseOverviewView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        health = get_db_health_payload()
        model_map = get_project_model_map()
        total_records = sum(m.objects.count() for m in model_map.values())

        db_size_bytes = None
        if health['engine'] == 'SQLite':
            db_path = connection.settings_dict.get('NAME')
            if db_path and os.path.exists(db_path):
                db_size_bytes = os.path.getsize(db_path)
        elif health['engine'] == 'MySQL':
            try:
                with connection.cursor() as cur:
                    cur.execute(
                        "SELECT SUM(data_length + index_length) FROM information_schema.TABLES WHERE table_schema = %s",
                        [connection.settings_dict.get('NAME')],
                    )
                    row = cur.fetchone()
                    db_size_bytes = int(row[0] or 0) if row else 0
            except Exception:
                db_size_bytes = None

        return Response({
            **health,
            'total_tables': len(model_map),
            'total_records': total_records,
            'database_size_bytes': db_size_bytes,
            'database_size_kb': round(db_size_bytes / 1024, 2) if db_size_bytes is not None else None,
        })


class DatabaseTablesView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        model_map = get_project_model_map()
        tables = []
        for table_name, model in sorted(model_map.items()):
            fks = [
                {'field': f.name, 'target_table': f.related_model._meta.db_table, 'type': '1:1' if f.one_to_one else 'N:1'}
                for f in model._meta.concrete_fields if f.is_relation and f.related_model
            ]
            last_updated = None
            for ts_field in ('updated_at', 'created_at', 'date_joined'):
                if ts_field in [f.name for f in model._meta.concrete_fields]:
                    latest = model.objects.order_by(f'-{ts_field}').values_list(ts_field, flat=True).first()
                    if latest:
                        last_updated = serialize_value(latest)
                    break

            tables.append({
                'table_name': table_name,
                'app_label': model._meta.app_label,
                'model_name': model._meta.object_name,
                'record_count': model.objects.count(),
                'column_count': len([f for f in model._meta.concrete_fields if f.name not in SENSITIVE_FIELDS]),
                'primary_key': model._meta.pk.name,
                'foreign_keys': fks,
                'last_updated': last_updated,
            })
        return Response({'tables': tables})


class DatabaseTableDetailView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, table_name):
        model = get_project_model_map().get(table_name)
        if not model:
            return Response({'detail': 'Table not found.'}, status=status.HTTP_404_NOT_FOUND)
        columns = []
        for f in model._meta.concrete_fields:
            if f.name in SENSITIVE_FIELDS:
                continue
            columns.append({
                'name': f.name,
                'column': f.column,
                'type': f.get_internal_type(),
                'primary_key': f.primary_key,
                'nullable': f.null,
                'editable': f.editable and not f.auto_created,
                'related_table': f.related_model._meta.db_table if f.is_relation and f.related_model else None,
            })
        return Response({'table_name': table_name, 'model_name': model._meta.object_name, 'columns': columns})


class DatabaseTableRecordsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, table_name):
        model = get_project_model_map().get(table_name)
        if not model:
            return Response({'detail': 'Table not found.'}, status=status.HTTP_404_NOT_FOUND)

        qs = model.objects.all()
        search = (request.query_params.get('search') or '').strip()
        if search:
            q_obj = Q()
            for f in model._meta.concrete_fields:
                if isinstance(f, (CharField, TextField)):
                    q_obj |= Q(**{f'{f.name}__icontains': search})
            if search.isdigit():
                q_obj |= Q(pk=int(search))
            qs = qs.filter(q_obj)

        sort_field = request.query_params.get('sort') or model._meta.pk.name
        valid_fields = {f.name for f in model._meta.concrete_fields if f.name not in SENSITIVE_FIELDS}
        if sort_field not in valid_fields:
            sort_field = model._meta.pk.name
        order = request.query_params.get('order', 'desc')
        qs = qs.order_by(f'-{sort_field}' if order == 'desc' else sort_field)

        page_size = min(50, max(1, int(request.query_params.get('page_size', 15))))
        page_num = max(1, int(request.query_params.get('page', 1)))
        paginator = Paginator(qs, page_size)
        page_obj = paginator.get_page(page_num)

        return Response({
            'table_name': table_name,
            'total': paginator.count,
            'page': page_obj.number,
            'num_pages': paginator.num_pages,
            'records': [serialize_instance(obj) for obj in page_obj.object_list],
        })

    def post(self, request, table_name):
        model = get_project_model_map().get(table_name)
        if not model:
            return Response({'detail': 'Table not found.'}, status=status.HTTP_404_NOT_FOUND)
        allowed = {f.attname: f for f in model._meta.concrete_fields if f.editable and not f.auto_created and f.name not in SENSITIVE_FIELDS}
        payload = {}
        for k, v in request.data.items():
            if k in allowed:
                payload[k] = v
            elif f'{k}_id' in allowed:
                payload[f'{k}_id'] = v
        try:
            obj = model.objects.create(**payload)
            DatabaseAuditLog.objects.create(
                actor=request.user,
                action='CREATE',
                table_name=table_name,
                record_id=str(obj.pk),
                details=f'Created record #{obj.pk}',
            )
            return Response(serialize_instance(obj), status=status.HTTP_201_CREATED)
        except Exception as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class DatabaseRecordDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, table_name, pk):
        model = get_project_model_map().get(table_name)
        if not model:
            return Response({'detail': 'Table not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            obj = model.objects.get(pk=pk)
        except model.DoesNotExist:
            return Response({'detail': 'Record not found.'}, status=status.HTTP_404_NOT_FOUND)

        allowed = {f.attname for f in model._meta.concrete_fields if f.editable and not f.auto_created and f.name not in SENSITIVE_FIELDS}
        for k, v in request.data.items():
            if k in allowed:
                setattr(obj, k, v)
            elif f'{k}_id' in allowed:
                setattr(obj, f'{k}_id', v)
        try:
            obj.save()
            DatabaseAuditLog.objects.create(
                actor=request.user,
                action='UPDATE',
                table_name=table_name,
                record_id=str(pk),
                details=f'Updated fields: {", ".join(request.data.keys())}',
            )
            return Response(serialize_instance(obj))
        except Exception as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, table_name, pk):
        model = get_project_model_map().get(table_name)
        if not model:
            return Response({'detail': 'Table not found.'}, status=status.HTTP_404_NOT_FOUND)
        try:
            obj = model.objects.get(pk=pk)
        except model.DoesNotExist:
            return Response({'detail': 'Record not found.'}, status=status.HTTP_404_NOT_FOUND)
        obj.delete()
        DatabaseAuditLog.objects.create(
            actor=request.user,
            action='DELETE',
            table_name=table_name,
            record_id=str(pk),
            details=f'Deleted record #{pk}',
        )
        return Response({'deleted': True, 'pk': pk})


class DatabaseRelationshipsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        model_map = get_project_model_map()
        nodes = []
        edges = []
        for table_name, model in sorted(model_map.items()):
            nodes.append({
                'id': table_name,
                'label': model._meta.object_name,
                'app': model._meta.app_label,
                'count': model.objects.count(),
            })
            for f in model._meta.concrete_fields:
                if f.is_relation and f.related_model and f.related_model._meta.app_label in PROJECT_APPS:
                    edges.append({
                        'from': table_name,
                        'to': f.related_model._meta.db_table,
                        'field': f.name,
                        'cardinality': '1:1' if f.one_to_one else 'N:1',
                    })
            for f in model._meta.many_to_many:
                if f.related_model and f.related_model._meta.app_label in PROJECT_APPS:
                    edges.append({
                        'from': table_name,
                        'to': f.related_model._meta.db_table,
                        'field': f.name,
                        'cardinality': 'M:N',
                    })
        return Response({'nodes': nodes, 'edges': edges})


class DatabaseMigrationsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        rows = list(
            MigrationRecorder.Migration.objects.all()
            .order_by('-applied')
            .values('id', 'app', 'name', 'applied')
        )
        return Response({'migrations': rows})


class DatabaseLogsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        logs = [
            {
                'id': l.id,
                'actor': l.actor.username if l.actor else 'system',
                'action': l.action,
                'table_name': l.table_name,
                'record_id': l.record_id,
                'details': l.details,
                'created_at': l.created_at.isoformat(),
            }
            for l in DatabaseAuditLog.objects.select_related('actor').all()[:100]
        ]
        return Response({'logs': logs})


class DatabaseBackupView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        model_map = get_project_model_map()
        snapshot = {}
        for table_name, model in sorted(model_map.items()):
            snapshot[table_name] = [serialize_instance(obj) for obj in model.objects.all()[:500]]
        DatabaseAuditLog.objects.create(
            actor=request.user,
            action='BACKUP_EXPORT',
            table_name='*',
            details=f'Exported JSON backup of {len(snapshot)} tables',
        )
        return Response({'exported_at': datetime.utcnow().isoformat(), 'tables': snapshot})
