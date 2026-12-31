from django.urls import path
from .db_views import (
    DatabaseBackupView,
    DatabaseLogsView,
    DatabaseMigrationsView,
    DatabaseOverviewView,
    DatabaseRecordDetailView,
    DatabaseRelationshipsView,
    DatabaseTableDetailView,
    DatabaseTableRecordsView,
    DatabaseTablesView,
    PublicHealthView,
)

urlpatterns = [
    path('health/', PublicHealthView.as_view(), name='db-health'),
    path('overview/', DatabaseOverviewView.as_view(), name='db-overview'),
    path('tables/', DatabaseTablesView.as_view(), name='db-tables'),
    path('tables/<str:table_name>/', DatabaseTableDetailView.as_view(), name='db-table-detail'),
    path('tables/<str:table_name>/records/', DatabaseTableRecordsView.as_view(), name='db-table-records'),
    path('tables/<str:table_name>/records/<str:pk>/', DatabaseRecordDetailView.as_view(), name='db-record-detail'),
    path('relationships/', DatabaseRelationshipsView.as_view(), name='db-relationships'),
    path('migrations/', DatabaseMigrationsView.as_view(), name='db-migrations'),
    path('logs/', DatabaseLogsView.as_view(), name='db-logs'),
    path('backup/', DatabaseBackupView.as_view(), name='db-backup'),
]
