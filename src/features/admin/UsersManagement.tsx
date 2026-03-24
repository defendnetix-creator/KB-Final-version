import { useEffect, useState } from 'react';
import {
  Search,
  Trash2,
  Shield,
  ShieldOff,
  Mail,
  Loader2,
  CheckCircle2,
  XCircle,
  UserCheck,
  UserX,
} from 'lucide-react';
import { motion } from 'motion/react';
import apiClient from '../../services/apiClient';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export const UsersManagement = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null); // userId being acted on
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/users');
      setUsers(res.data);
    } catch {
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  // Toggle ADMIN ↔ USER
  const handleRoleToggle = async (user: any) => {
    setActionLoading(user.id);
    try {
      const res = await apiClient.patch(`/users/${user.id}/role`);
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: res.data.role } : u));
      toast.success(
        res.data.role === 'ADMIN'
          ? `${user.firstName} promoted to Admin`
          : `${user.firstName} changed to User`
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update role');
    } finally {
      setActionLoading(null);
    }
  };

  // Toggle ACTIVE ↔ INACTIVE
  const handleStatusToggle = async (user: any) => {
    setActionLoading(user.id + '-status');
    try {
      const res = await apiClient.patch(`/users/${user.id}/status`);
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, status: res.data.status } : u));
      toast.success(
        res.data.status === 'ACTIVE'
          ? `${user.firstName} has been activated`
          : `${user.firstName} has been suspended`
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteClick = (user: any) => {
    setSelectedUser(user);
    setIsDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedUser) return;
    setActionLoading(selectedUser.id + '-delete');
    try {
      await apiClient.delete(`/users/${selectedUser.id}`);
      setUsers(prev => prev.filter(u => u.id !== selectedUser.id));
      toast.success(`${selectedUser.firstName} ${selectedUser.lastName} permanently deleted`);
      setIsDeleteOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = users.filter(user =>
    `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Users Management</h2>
          <p className="text-slate-500 font-medium">Manage platform access, roles, and user accounts.</p>
        </div>
        <div className="flex items-center gap-3 text-sm font-bold text-slate-500 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
          <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
          {users.filter(u => u.status !== 'INACTIVE').length} Active ·{' '}
          <span className="text-orange-500">
            {users.filter(u => u.status === 'INACTIVE').length} Suspended
          </span>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={confirmDelete}
        title="Permanently Delete User"
        message={`Are you sure you want to permanently delete "${selectedUser?.firstName} ${selectedUser?.lastName}"? This cannot be undone and will remove all their data.`}
        loading={actionLoading === selectedUser?.id + '-delete'}
      />

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full h-12 pl-12 pr-4 bg-slate-50 border border-transparent focus:bg-white focus:border-blue-500 rounded-xl text-slate-900 placeholder:text-slate-500 transition-all outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">User</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Role</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-400 font-bold">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                      Loading users...
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-slate-400 font-bold">No users found.</td>
                </tr>
              ) : (
                filteredUsers.map(user => {
                  const isSelf = user.id === currentUser?.id;
                  const isRoleLoading = actionLoading === user.id;
                  const isStatusLoading = actionLoading === user.id + '-status';
                  const isDeleteLoading = actionLoading === user.id + '-delete';
                  const isSuspended = user.status === 'INACTIVE';

                  return (
                    <motion.tr
                      key={user.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-slate-50/50 transition-colors"
                    >
                      {/* User info */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-sm ${
                            isSuspended ? 'bg-slate-100 text-slate-400' : 'bg-blue-50 text-blue-600'
                          }`}>
                            {user.firstName[0]}{user.lastName[0]}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">
                              {user.firstName} {user.lastName}
                              {isSelf && <span className="ml-2 text-[10px] font-black text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">You</span>}
                            </p>
                            <div className="flex items-center gap-1 text-slate-400">
                              <Mail className="w-3 h-3" />
                              <span className="text-xs font-medium">{user.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          user.role === 'ADMIN'
                            ? 'bg-blue-50 text-blue-600'
                            : 'bg-slate-100 text-slate-500'
                        }`}>
                          <Shield className="w-3 h-3" />
                          {user.role}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          isSuspended
                            ? 'bg-orange-50 text-orange-600'
                            : 'bg-emerald-50 text-emerald-600'
                        }`}>
                          {isSuspended
                            ? <XCircle className="w-3 h-3" />
                            : <CheckCircle2 className="w-3 h-3" />
                          }
                          {isSuspended ? 'Suspended' : 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {!isSelf && (
                            <>
                              {/* Role toggle */}
                              <button
                                onClick={() => handleRoleToggle(user)}
                                disabled={!!actionLoading}
                                title={user.role === 'ADMIN' ? 'Demote to User' : 'Promote to Admin'}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${
                                  user.role === 'ADMIN'
                                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                }`}
                              >
                                {isRoleLoading
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : user.role === 'ADMIN'
                                    ? <ShieldOff className="w-3.5 h-3.5" />
                                    : <Shield className="w-3.5 h-3.5" />
                                }
                                {user.role === 'ADMIN' ? 'Make User' : 'Make Admin'}
                              </button>

                              {/* Suspend / Activate toggle */}
                              <button
                                onClick={() => handleStatusToggle(user)}
                                disabled={!!actionLoading}
                                title={isSuspended ? 'Activate account' : 'Suspend account'}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${
                                  isSuspended
                                    ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                                    : 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                                }`}
                              >
                                {isStatusLoading
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : isSuspended
                                    ? <UserCheck className="w-3.5 h-3.5" />
                                    : <UserX className="w-3.5 h-3.5" />
                                }
                                {isSuspended ? 'Activate' : 'Suspend'}
                              </button>

                              {/* Hard delete */}
                              <button
                                onClick={() => handleDeleteClick(user)}
                                disabled={!!actionLoading}
                                title="Permanently delete user"
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-600 hover:bg-red-100 transition-all disabled:opacity-50"
                              >
                                {isDeleteLoading
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : <Trash2 className="w-3.5 h-3.5" />
                                }
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
