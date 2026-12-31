import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  GitBranch,
  HardDrive,
  History,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Table2,
  Trash2,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

const SUB_TABS = [
  { id: 'overview', label: 'Database Overview', icon: Activity },
  { id: 'connections', label: 'Connections', icon: Server },
  { id: 'tables', label: 'Tables', icon: Table2 },
  { id: 'records', label: 'Table Records', icon: Database },
  { id: 'relationships', label: 'Relationships (ER)', icon: GitBranch },
  { id: 'logs', label: 'Query & Audit Logs', icon: ShieldCheck },
  { id: 'backup', label: 'Backup & Export', icon: HardDrive },
  { id: 'migrations', label: 'Migration History', icon: History },
];

export default function DatabaseManager() {
  const { addToast } = useToast();
  const [subTab, setSubTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [metadataError, setMetadataError] = useState('');
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [schema, setSchema] = useState([]);
  const [recordsData, setRecordsData] = useState({ records: [], total: 0, page: 1, num_pages: 1 });
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [relationships, setRelationships] = useState({ nodes: [], edges: [] });
  const [activeNode, setActiveNode] = useState(null);
  const [migrations, setMigrations] = useState([]);
  const [logs, setLogs] = useState([]);

  const [modalMode, setModalMode] = useState(null); // 'view' | 'create' | 'edit'
  const [activeRecord, setActiveRecord] = useState({});

  const loadOverviewAndTables = async () => {
    setMetadataLoading(true);
    setMetadataError('');
    try {
      const [ovRes, tbRes] = await Promise.all([
        api.get('/database/overview/'),
        api.get('/database/tables/'),
      ]);
      setOverview(ovRes.data);
      const list = tbRes.data.tables || [];
      setTables(list);
      if (list.length > 0 && !selectedTable) {
        setSelectedTable(list[0].table_name);
      }
    } catch (error) {
      const message = error.response?.status === 401 || error.response?.status === 403
        ? 'Your admin session is not authorized to view database metadata. Sign in again with an admin account.'
        : error.response
          ? 'The backend could not read database metadata. Check that migrations are applied, then retry.'
          : 'The backend could not be reached. Check that it is running, then retry.';
      setMetadataError(message);
      addToast(message, 'error');
    } finally {
      setMetadataLoading(false);
    }
  };

  useEffect(() => {
    loadOverviewAndTables();
  }, []);

  useEffect(() => {
    if (subTab === 'relationships') {
      api.get('/database/relationships/').then((res) => setRelationships(res.data)).catch(() => {});
    } else if (subTab === 'migrations') {
      api.get('/database/migrations/').then((res) => setMigrations(res.data.migrations || [])).catch(() => {});
    } else if (subTab === 'logs') {
      api.get('/database/logs/').then((res) => setLogs(res.data.logs || [])).catch(() => {});
    }
  }, [subTab]);

  const loadTableRecords = async (tbl = selectedTable, p = page, s = search, sf = sortField, so = sortOrder) => {
    if (!tbl) return;
    try {
      const params = new URLSearchParams({ page: p, page_size: 12, order: so });
      if (s) params.set('search', s);
      if (sf) params.set('sort', sf);
      const [schRes, recRes] = await Promise.all([
        api.get(`/database/tables/${tbl}/`),
        api.get(`/database/tables/${tbl}/records/?${params.toString()}`),
      ]);
      setSchema(schRes.data.columns || []);
      setRecordsData(recRes.data);
    } catch {
      addToast('Failed to load table records.', 'error');
    }
  };

  useEffect(() => {
    if (subTab === 'records' && selectedTable) {
      loadTableRecords();
    }
  }, [subTab, selectedTable, page, search, sortField, sortOrder]);

  const openTableInViewer = (tblName) => {
    setSelectedTable(tblName);
    setPage(1);
    setSearch('');
    setSortField('');
    setSubTab('records');
  };

  const handleSort = (col) => {
    if (sortField === col) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(col);
      setSortOrder('asc');
    }
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    try {
      if (modalMode === 'create') {
        await api.post(`/database/tables/${selectedTable}/records/`, activeRecord);
        addToast('Record created in database.');
      } else if (modalMode === 'edit') {
        await api.patch(`/database/tables/${selectedTable}/records/${activeRecord.id}/`, activeRecord);
        addToast('Record updated.');
      }
      setModalMode(null);
      loadTableRecords();
      loadOverviewAndTables();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Validation error.', 'error');
    }
  };

  const handleDeleteRecord = async (pk) => {
    if (!window.confirm(`Delete record #${pk} from ${selectedTable}?`)) return;
    try {
      await api.delete(`/database/tables/${selectedTable}/records/${pk}/`);
      addToast('Record deleted.', 'info');
      loadTableRecords();
      loadOverviewAndTables();
    } catch {
      addToast('Could not delete record.', 'error');
    }
  };

  const downloadBackup = async () => {
    try {
      const { data } = await api.get('/database/backup/');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zestcraft_db_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Database JSON backup exported!');
    } catch {
      addToast('Backup export failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-neutral-100">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                active ? 'bg-[#141414] text-white' : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#FF5A1F]" />
              {t.label}
            </button>
          );
        })}
      </div>

      {metadataError && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <p>{metadataError}</p>
          <button
            type="button"
            onClick={loadOverviewAndTables}
            disabled={metadataLoading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-rose-800 shadow-sm transition hover:bg-rose-100 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${metadataLoading ? 'animate-spin' : ''}`} />
            {metadataLoading ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}
      {metadataLoading && !overview && !metadataError && (
        <p role="status" className="rounded-2xl border border-neutral-100 bg-white px-4 py-3 text-sm text-neutral-500">
          Loading database metadata…
        </p>
      )}

      {/* OVERVIEW */}
      {subTab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Connection Status', val: overview.database_connected ? 'Connected' : 'Error', sub: `${overview.engine} • ${overview.database_name}` },
              { label: 'Total Tables', val: overview.total_tables, sub: 'Active ORM models' },
              { label: 'Total Records', val: overview.total_records, sub: `DB Size: ${overview.database_size_kb ?? 'N/A'} KB` },
              { label: 'Migrations', val: overview.migration_status.toUpperCase(), sub: overview.last_migration || 'Synced' },
            ].map((k) => (
              <div key={k.label} className="p-5 rounded-3xl bg-white border border-neutral-100 shadow-sm">
                <p className="text-xs font-semibold text-neutral-500">{k.label}</p>
                <p className="text-2xl font-extrabold text-[#141414] mt-1">{k.val}</p>
                <p className="text-[11px] text-neutral-400 mt-1 truncate">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm">
            <h3 className="font-extrabold text-base mb-4">Records Distribution Across Tables</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              {tables.map((t) => (
                <div key={t.table_name} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <button onClick={() => openTableInViewer(t.table_name)} className="font-mono hover:text-[#FF5A1F] cursor-pointer">
                      {t.table_name}
                    </button>
                    <span>{t.record_count} rows</span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.max(4, t.record_count * 4))}%` }}
                      className="h-full bg-[#FF5A1F] rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CONNECTIONS */}
      {subTab === 'connections' && overview && (
        <div className="p-6 rounded-3xl bg-white border border-neutral-100 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Active Database Connection
            </h3>
            <button onClick={loadOverviewAndTables} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 text-xs font-bold cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Re-check
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-neutral-50"><p className="text-xs text-neutral-500">Engine</p><p className="font-bold">{overview.engine}</p></div>
            <div className="p-4 rounded-2xl bg-neutral-50"><p className="text-xs text-neutral-500">Database Name</p><p className="font-bold">{overview.database_name}</p></div>
            <div className="p-4 rounded-2xl bg-neutral-50"><p className="text-xs text-neutral-500">Applied Migrations</p><p className="font-bold">{overview.applied_migrations}</p></div>
            <div className="p-4 rounded-2xl bg-neutral-50"><p className="text-xs text-neutral-500">Security Mode</p><p className="font-bold text-emerald-700">ORM Parameterized • Credentials Masked</p></div>
          </div>
        </div>
      )}

      {/* TABLES */}
      {subTab === 'tables' && (
        <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="p-4">Table Name</th>
                <th className="p-4">Model</th>
                <th className="p-4">Records</th>
                <th className="p-4">Columns</th>
                <th className="p-4">Primary Key</th>
                <th className="p-4">Foreign Keys</th>
                <th className="p-4">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {tables.map((t) => (
                <tr key={t.table_name} onClick={() => openTableInViewer(t.table_name)} className="hover:bg-[#FFF9F5] cursor-pointer transition">
                  <td className="p-4 font-mono font-bold text-[#FF5A1F]">{t.table_name}</td>
                  <td className="p-4 font-medium">{t.model_name}</td>
                  <td className="p-4 font-bold">{t.record_count}</td>
                  <td className="p-4">{t.column_count}</td>
                  <td className="p-4 font-mono text-xs">{t.primary_key}</td>
                  <td className="p-4 text-xs text-neutral-500">{t.foreign_keys.map((f) => f.target_table).join(', ') || '—'}</td>
                  <td className="p-4 text-xs text-neutral-500">{t.last_updated ? t.last_updated.slice(0, 19).replace('T', ' ') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TABLE RECORD VIEWER */}
      {subTab === 'records' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-neutral-100">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedTable}
                onChange={(e) => { setSelectedTable(e.target.value); setPage(1); }}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 text-sm font-mono font-bold"
              >
                {tables.map((t) => <option key={t.table_name} value={t.table_name}>{t.table_name} ({t.record_count})</option>)}
              </select>
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search records..."
                  className="pl-9 pr-3 py-2 rounded-xl bg-neutral-100 text-sm outline-none"
                />
              </div>
            </div>
            <button
              onClick={() => { setActiveRecord({}); setModalMode('create'); }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF5A1F] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Record
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 uppercase text-neutral-500">
                <tr>
                  {schema.slice(0, 7).map((col) => (
                    <th key={col.name} onClick={() => handleSort(col.name)} className="p-3.5 cursor-pointer hover:text-[#FF5A1F] whitespace-nowrap">
                      {col.name} {sortField === col.name ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  ))}
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {recordsData.records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-neutral-50">
                    {schema.slice(0, 7).map((col) => (
                      <td key={col.name} className="p-3.5 max-w-44 truncate">{String(rec[col.name] ?? '')}</td>
                    ))}
                    <td className="p-3.5 text-right whitespace-nowrap space-x-2">
                      <button onClick={() => { setActiveRecord(rec); setModalMode('view'); }} className="text-neutral-500 hover:text-[#141414] cursor-pointer"><Eye className="w-4 h-4 inline" /></button>
                      <button onClick={() => { setActiveRecord(rec); setModalMode('edit'); }} className="text-blue-600 hover:text-blue-800 cursor-pointer"><Edit3 className="w-4 h-4 inline" /></button>
                      <button onClick={() => handleDeleteRecord(rec.id)} className="text-red-500 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4 inline" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>Total: {recordsData.total} records (Page {recordsData.page} of {recordsData.num_pages})</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg bg-white border disabled:opacity-40 cursor-pointer">Prev</button>
              <button disabled={page >= recordsData.num_pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg bg-white border disabled:opacity-40 cursor-pointer">Next</button>
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE ER DIAGRAM */}
      {subTab === 'relationships' && (
        <div className="p-6 rounded-3xl bg-white border border-neutral-100 space-y-6">
          <div>
            <h3 className="font-extrabold text-lg">Interactive Entity-Relationship Map</h3>
            <p className="text-xs text-neutral-500">Click any entity node to inspect its foreign key and many-to-many connections.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {relationships.nodes.map((node) => {
              const isSelected = activeNode === node.id;
              const isConnected = activeNode && relationships.edges.some((e) => (e.from === activeNode && e.to === node.id) || (e.to === activeNode && e.from === node.id));
              return (
                <button
                  key={node.id}
                  onClick={() => setActiveNode(isSelected ? null : node.id)}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#FF5A1F] text-white border-[#FF5A1F] shadow-lg'
                      : isConnected
                      ? 'bg-[#FFF4EE] border-[#FF5A1F] text-[#141414]'
                      : 'bg-neutral-50 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <p className="font-mono text-xs font-extrabold truncate">{node.id}</p>
                  <p className={`text-[11px] mt-0.5 ${isSelected ? 'text-orange-100' : 'text-neutral-500'}`}>{node.count} rows</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-4 border-t border-neutral-100">
            {relationships.edges
              .filter((e) => !activeNode || e.from === activeNode || e.to === activeNode)
              .map((edge, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-neutral-50 border border-neutral-100 flex items-center justify-between text-xs">
                  <span className="font-mono font-bold">{edge.from}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#141414] text-white text-[10px] font-bold">{edge.cardinality} ({edge.field})</span>
                  <span className="font-mono font-bold text-[#FF5A1F]">{edge.to}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {subTab === 'logs' && (
        <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-50 uppercase text-neutral-500">
              <tr><th className="p-4">Actor</th><th className="p-4">Action</th><th className="p-4">Table</th><th className="p-4">Details</th><th className="p-4">Timestamp</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {logs.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-neutral-400">No database audit events recorded yet.</td></tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-4 font-bold">{l.actor}</td>
                    <td className="p-4"><span className="px-2 py-0.5 rounded-full bg-[#FFF4EE] text-[#FF5A1F] font-bold">{l.action}</span></td>
                    <td className="p-4 font-mono">{l.table_name}</td>
                    <td className="p-4">{l.details}</td>
                    <td className="p-4 text-neutral-500">{l.created_at.slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* BACKUP */}
      {subTab === 'backup' && (
        <div className="p-8 rounded-3xl bg-white border border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-lg">Export Database Snapshot</h3>
            <p className="text-sm text-neutral-500 mt-1">Download a sanitized JSON backup of all application tables (passwords excluded).</p>
          </div>
          <button onClick={downloadBackup} className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#141414] hover:bg-[#FF5A1F] text-white text-sm font-bold transition cursor-pointer">
            <Download className="w-4 h-4" /> Download JSON Backup
          </button>
        </div>
      )}

      {/* MIGRATIONS */}
      {subTab === 'migrations' && (
        <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-neutral-50 uppercase text-neutral-500">
              <tr><th className="p-4">App</th><th className="p-4">Migration Name</th><th className="p-4">Applied At</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {migrations.map((m) => (
                <tr key={m.id}>
                  <td className="p-4 font-bold">{m.app}</td>
                  <td className="p-4 font-mono">{m.name}</td>
                  <td className="p-4 text-neutral-500">{String(m.applied).slice(0, 19).replace('T', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* RECORD MODAL */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-lg capitalize">{modalMode} Record — {selectedTable}</h3>
            {modalMode === 'view' ? (
              <pre className="p-4 rounded-2xl bg-neutral-50 text-xs overflow-x-auto">{JSON.stringify(activeRecord, null, 2)}</pre>
            ) : (
              <form onSubmit={handleSaveRecord} className="space-y-3">
                {schema.filter((c) => c.editable).map((col) => (
                  <div key={col.name}>
                    <label className="text-xs font-bold text-neutral-600">{col.name} ({col.type})</label>
                    <input
                      value={activeRecord[col.name] ?? ''}
                      onChange={(e) => setActiveRecord({ ...activeRecord, [col.name]: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-sm"
                    />
                  </div>
                ))}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalMode(null)} className="px-4 py-2 rounded-xl bg-neutral-100 text-xs font-bold cursor-pointer">Cancel</button>
                  <button className="px-5 py-2 rounded-xl bg-[#FF5A1F] text-white text-xs font-bold cursor-pointer">Save</button>
                </div>
              </form>
            )}
            {modalMode === 'view' && (
              <div className="flex justify-end">
                <button onClick={() => setModalMode(null)} className="px-4 py-2 rounded-xl bg-[#141414] text-white text-xs font-bold cursor-pointer">Close</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
