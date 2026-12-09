import React, { useEffect, useState } from 'react';
import { Building2, Edit3, Key, Plus, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import {
  deleteCustomRole,
  deleteDepartment,
  fetchUserPermissionOverride,
  makeId,
  saveDepartment,
  saveRole,
  saveUserPermissionOverride,
} from '../../services/caspianService';
import {
  PERMISSION_CATALOG,
  type Department,
  type PermissionKey,
  type Role,
} from '../../types/caspian';
import { CaspianModal } from '../../components/CaspianUI';

export const RankManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, isFounder } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [form, setForm] = useState({
    id: '',
    name: '',
    nameFa: '',
    priority: 20,
    color: '#287BFF',
    permissions: [] as PermissionKey[],
  });

  const openCreate = () => {
    setEditingRole(null);
    setForm({
      id: makeId('rank'),
      name: '',
      nameFa: '',
      priority: 20,
      color: '#287BFF',
      permissions: ['internal_chat'],
    });
    setModalOpen(true);
  };

  const openEdit = (role: Role) => {
    setEditingRole(role);
    setForm({
      id: role.id,
      name: role.name,
      nameFa: role.nameFa,
      priority: role.priority,
      color: role.color || '#287BFF',
      permissions: role.permissions,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    await saveRole({
      actor: staffProfile,
      role: { ...form, isSystem: editingRole?.isSystem ?? false },
      isNew: !editingRole,
    });
    setModalOpen(false);
  };

  const togglePerm = (perm: PermissionKey) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">مدیریت رنک‌ها و سلسله‌مراتب</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            رنک‌ها و مجوزها مستقل هستند؛ بنیان‌گذار می‌تواند رنک سفارشی ایجاد و دسترسی‌ها را تنظیم کند.
          </p>
        </div>
        {isFounder && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>ساخت رنک سفارشی</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.roles.map((r) => (
          <div key={r.id} className="caspian-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-white" style={{ color: r.color || '#FFFFFF' }}>
                  {r.nameFa}
                </div>
                <div className="text-[11px] font-mono-tabular text-[#9AA4B2]">
                  {r.name} · اولویت: {r.priority}
                </div>
              </div>
              {isFounder && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(r)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#F4C96B]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {!r.isSystem && (
                    <button
                      type="button"
                      onClick={() => staffProfile && deleteCustomRole(staffProfile, r)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="text-[11px] text-[#9AA4B2] pt-2 border-t border-white/10">
              تعداد مجوزهای متصل: <strong className="text-white">{r.permissions.length}</strong> مجوز
            </div>
          </div>
        ))}
      </div>

      <CaspianModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRole ? `ویرایش رنک: ${editingRole.nameFa}` : 'ایجاد رنک جدید'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام فارسی رنک</label>
              <input
                type="text"
                required
                value={form.nameFa}
                onChange={(e) => setForm((p) => ({ ...p, nameFa: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام لاتین</label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">اولویت عددی (۱ تا ۱۰۰)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">رنگ شاخص</label>
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
                className="w-full h-10 rounded-xl bg-[#070B12] border border-white/10 px-2 py-1"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-[#9AA4B2]">مجوزهای رنک</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-3 rounded-xl bg-[#070B12] border border-white/10">
              {PERMISSION_CATALOG.map((p) => (
                <label key={p.id} className="flex items-start gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(p.id)}
                    onChange={() => togglePerm(p.id)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-semibold block">{p.labelFa}</span>
                    <span className="text-[10px] text-[#9AA4B2]">{p.category}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm"
          >
            ذخیره رنک
          </button>
        </form>
      </CaspianModal>
    </div>
  );
};

export const PermissionManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, isFounder } = useAuth();
  const [selectedUid, setSelectedUid] = useState('');
  const [granted, setGranted] = useState<PermissionKey[]>([]);
  const [revoked, setRevoked] = useState<PermissionKey[]>([]);
  const [groupName, setGroupName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedUid) return;
    fetchUserPermissionOverride(selectedUid).then((ov) => {
      setGranted(ov?.grantedPermissions ?? []);
      setRevoked(ov?.revokedPermissions ?? []);
      setGroupName(ov?.customGroupName ?? '');
    });
  }, [selectedUid]);

  const selectedUser = data.users.find((u) => u.uid === selectedUid) || null;
  const userRole = data.roles.find((r) => r.id === selectedUser?.rankId) || null;

  const handleSave = async () => {
    if (!staffProfile || !selectedUser) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await saveUserPermissionOverride({
        actor: staffProfile,
        targetUserId: selectedUser.uid,
        targetUserName: `${selectedUser.firstName} ${selectedUser.lastName}`,
        grantedPermissions: granted,
        revokedPermissions: revoked,
        customGroupName: groupName,
      });
      setSavedMsg('تنظیمات دسترسی فردی با موفقیت در پایگاه داده ذخیره و ممیزی شد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">مدیریت پیشرفته دسترسی‌ها (RBAC)</h1>
        <p className="text-xs text-[#9AA4B2] mt-1">
          اعطا یا سلب مجوزهای فردی مستقل از رنک و تعریف گروه‌های مجوز سفارشی
        </p>
      </div>

      <div className="caspian-surface rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs text-[#9AA4B2]">انتخاب عضو کادر</label>
            <select
              value={selectedUid}
              onChange={(e) => {
                setSelectedUid(e.target.value);
                setSavedMsg(null);
              }}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            >
              <option value="">یک کاربر را انتخاب کنید...</option>
              {data.users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.firstName} {u.lastName} (@{u.username})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-[#9AA4B2]">نام گروه مجوز سفارشی (اختیاری)</label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="مثلاً تیم بازرسی ویژه شبانه"
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        {savedMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            {savedMsg}
          </div>
        )}

        {selectedUser && (
          <div className="space-y-4">
            <div className="text-xs text-[#9AA4B2] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#F4C96B]" />
              <span>رنک فعلی کاربر: <strong className="text-white">{userRole?.nameFa || selectedUser.rankId}</strong></span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PERMISSION_CATALOG.map((perm) => {
                const inRole = userRole?.permissions.includes(perm.id) ?? false;
                const isGranted = granted.includes(perm.id);
                const isRevoked = revoked.includes(perm.id);

                return (
                  <div
                    key={perm.id}
                    className="p-3.5 rounded-xl bg-[#070B12] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-white">{perm.labelFa}</div>
                      <div className="text-[11px] text-[#9AA4B2]">
                        {perm.category} · پایه رنک: {inRole ? 'دارد' : 'ندارد'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!isFounder}
                        onClick={() => {
                          setRevoked((p) => p.filter((x) => x !== perm.id));
                          setGranted((p) =>
                            p.includes(perm.id) ? p.filter((x) => x !== perm.id) : [...p, perm.id],
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          isGranted
                            ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                            : 'bg-white/5 text-[#9AA4B2]'
                        }`}
                      >
                        اعطا
                      </button>
                      <button
                        type="button"
                        disabled={!isFounder}
                        onClick={() => {
                          setGranted((p) => p.filter((x) => x !== perm.id));
                          setRevoked((p) =>
                            p.includes(perm.id) ? p.filter((x) => x !== perm.id) : [...p, perm.id],
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          isRevoked
                            ? 'bg-red-500/25 text-red-300 border border-red-500/50'
                            : 'bg-white/5 text-[#9AA4B2]'
                        }`}
                      >
                        سلب
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {isFounder && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
              >
                <Key className="w-4 h-4" />
                <span>{saving ? 'در حال ذخیره...' : 'ذخیره مجوزهای فردی'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const DepartmentManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, isFounder } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [form, setForm] = useState({
    id: '',
    name: '',
    nameFa: '',
    description: '',
    leadUserId: '',
  });

  const openNew = () => {
    setEditingDept(null);
    setForm({ id: makeId('dept'), name: '', nameFa: '', description: '', leadUserId: '' });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditingDept(d);
    setForm({
      id: d.id,
      name: d.name,
      nameFa: d.nameFa,
      description: d.description || '',
      leadUserId: d.leadUserId || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    await saveDepartment({ actor: staffProfile, department: form, isNew: !editingDept });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">مدیریت دپارتمان‌ها</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            سازمان‌دهی واحدهای عملیاتی و تعیین سرپرست هر بخش
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
        >
          <Plus className="w-4 h-4" />
          <span>دپارتمان جدید</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.departments.map((d) => {
          const lead = data.users.find((u) => u.uid === d.leadUserId);
          const count = data.users.filter((u) => u.departmentId === d.id).length;
          return (
            <div key={d.id} className="caspian-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[#287BFF]" />
                  <div>
                    <h3 className="text-sm font-bold text-white">{d.nameFa}</h3>
                    <div className="text-[11px] font-mono-tabular text-[#9AA4B2]">{d.name}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(d)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#F4C96B]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {isFounder && (
                    <button
                      type="button"
                      onClick={() => staffProfile && deleteDepartment(staffProfile, d)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#9AA4B2]">{d.description || '—'}</p>
              <div className="text-[11px] text-[#9AA4B2] pt-2 border-t border-white/10 flex justify-between">
                <span>سرپرست: {lead ? `${lead.firstName} ${lead.lastName}` : 'تعیین‌نشده'}</span>
                <span>تعداد اعضا: {count}</span>
              </div>
            </div>
          );
        })}
      </div>

      <CaspianModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDept ? 'ویرایش دپارتمان' : 'ایجاد دپارتمان جدید'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام فارسی</label>
              <input
                type="text"
                required
                value={form.nameFa}
                onChange={(e) => setForm((p) => ({ ...p, nameFa: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام لاتین</label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">سرپرست دپارتمان</label>
            <select
              value={form.leadUserId}
              onChange={(e) => setForm((p) => ({ ...p, leadUserId: e.target.value }))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            >
              <option value="">بدون سرپرست</option>
              {data.users
                .filter((u) => u.status === 'APPROVED')
                .map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.firstName} {u.lastName}
                  </option>
                ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">توضیحات</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm"
          >
            ذخیره دپارتمان
          </button>
        </form>
      </CaspianModal>
    </div>
  );
};
