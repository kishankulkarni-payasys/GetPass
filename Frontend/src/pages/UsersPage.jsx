import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { createUser, deleteUser, getUsers, updateUser } from '../api/users'
import { userKeys } from '../api/queryKeys'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import ListState from '../components/ui/ListState'
import Pagination from '../components/ui/Pagination'
import { usePagination } from '../hooks/usePagination'
import PageHeading from '../components/PageHeading'
import ProjectAssignment from '../components/ProjectAssignment'
import RecordCard, { RecordCardList } from '../components/ui/RecordCard'
import Select from '../components/ui/Select'
import { apiErrorDetail, apiErrorMessage, translateApiDetail } from '../i18n/apiErrors'
import { ROLE_OPTIONS, ROLES, isProjectScopedRole, roleLabel } from '../navigation/navItems'
import './UsersPage.css'

const initialForm = { username: '', password: '', full_name: '', role: ROLES.securityGuard, project_ids: [] }

const CREATE_FORM_ID = 'create-user-form'
const MAX_INITIALS = 2


function initialsOf(fullName = '') {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_INITIALS)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function RoleOptions() {
  const { t } = useLanguage()
  return ROLE_OPTIONS.map((role) => (
    <option key={role} value={role}>{roleLabel(role, t)}</option>
  ))
}

function ActiveBadge({ isActive }) {
  const { t } = useLanguage()
  return <Badge tone={isActive ? 'green' : 'slate'}>{isActive ? t('usersActive') : t('usersInactive')}</Badge>
}

function StatusBadges({ user, isSelf }) {
  const { t } = useLanguage()
  return (
    <span className="users-card-badges">
      {isSelf && <Badge tone="blue">{t('usersYou')}</Badge>}
      <ActiveBadge isActive={user.is_active} />
    </span>
  )
}

function UserCard({ user, isSelf, isConfirmingDelete, onRoleChange, onToggleActive, onDeleteClick, onProjectsChange }) {
  const { t } = useLanguage()
  const roleSelectId = `card-role-${user.id}`
  return (
    <RecordCard
      title={user.full_name}
      subtitle={`@${user.username}`}
      leading={<span className="users-avatar" aria-hidden="true">{initialsOf(user.full_name)}</span>}
      badge={<StatusBadges user={user} isSelf={isSelf} />}
      actions={
        <>
          <Button variant="warning" size="sm" onClick={() => onToggleActive(user)} disabled={isSelf}>
            {user.is_active ? t('usersDeactivate') : t('usersActivate')}
          </Button>
          <Button variant="danger" size="sm" onClick={() => onDeleteClick(user)} disabled={isSelf}>
            {isConfirmingDelete ? t('usersConfirmDelete') : t('usersDelete')}
          </Button>
        </>
      }
    >
      <label className="users-role-label" htmlFor={roleSelectId}>{t('usersAccountRole')}</label>
      <Select
        id={roleSelectId}
        className="users-role-select w-full"
        value={user.role}
        disabled={isSelf}
        onChange={(e) => onRoleChange(user, e.target.value)}
      >
        <RoleOptions />
      </Select>
      {isProjectScopedRole(user.role) && (
        <div className="mt-3">
          <span className="users-role-label">{t('usersProjectsLabel')}</span>
          <ProjectAssignment
            role={user.role}
            selectedIds={user.project_ids ?? []}
            onChange={(ids) => onProjectsChange(user, ids)}
            idPrefix={`card-${user.id}`}
            showLabel={false}
          />
        </div>
      )}
    </RecordCard>
  )
}

// How long the "Confirm delete" state stays armed before the button reverts to "Delete".
const DELETE_CONFIRM_TIMEOUT_MS = 4000

export default function UsersPage() {
  const { user: currentUser } = useAuth()
  const { t } = useLanguage()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const usersQuery = useQuery({ queryKey: userKeys.list(), queryFn: getUsers })
  const users = usersQuery.data ?? []
  const loading = usersQuery.isFetching
  // Holds { detail } (the raw server text or null), translated at render time
  // so an error on screen follows a language switch.
  const loadError = usersQuery.isError ? { detail: apiErrorDetail(usersQuery.error) } : null
  const [form, setForm] = useState(initialForm)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  // Mobile only: the create form starts collapsed so the user list is visible first.
  const [createOpen, setCreateOpen] = useState(false)
  const confirmTimerRef = useRef(null)
  const pagination = usePagination(users)

  const refresh = () => usersQuery.refetch()
  const invalidate = () => queryClient.invalidateQueries({ queryKey: userKeys.list() })

  const createMutation = useMutation({ mutationFn: createUser })
  const updateMutation = useMutation({ mutationFn: ({ id, updates }) => updateUser(id, updates) })
  const deleteMutation = useMutation({ mutationFn: deleteUser })
  const submitting = createMutation.isPending

  // Clear a pending confirm timer so it cannot set state after the page unmounts.
  useEffect(() => () => clearTimeout(confirmTimerRef.current), [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => {
      // Switching to a role that is not project-scoped leaves any picked
      // projects behind, so a later switch back to a scoped role starts clean.
      if (name === 'role' && !isProjectScopedRole(value)) return { ...prev, role: value, project_ids: [] }
      return { ...prev, [name]: value }
    })
  }

  const handleCreateProjectsChange = (projectIds) => {
    setForm((prev) => ({ ...prev, project_ids: projectIds }))
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    try {
      await createMutation.mutateAsync(form)
      setForm(initialForm)
      setCreateOpen(false)
      invalidate()
      showToast(t('usersToastCreated'), 'success')
    } catch (err) {
      // The session-expired toast already explains this failure.
      if (!err.isSessionExpired) showToast(apiErrorMessage(err, t, 'usersErrorCreate'), 'error')
    }
  }

  const handleToggleActive = async (targetUser) => {
    try {
      await updateMutation.mutateAsync({ id: targetUser.id, updates: { is_active: !targetUser.is_active } })
      invalidate()
      showToast(t(targetUser.is_active ? 'usersToastDeactivated' : 'usersToastActivated'), 'success')
    } catch (err) {
      // The session-expired toast already explains this failure.
      if (!err.isSessionExpired) showToast(apiErrorMessage(err, t, 'usersErrorUpdate'), 'error')
    }
  }

  const handleRoleChange = async (targetUser, role) => {
    try {
      await updateMutation.mutateAsync({ id: targetUser.id, updates: { role } })
      invalidate()
      showToast(t('usersToastRoleUpdated'), 'success')
    } catch (err) {
      // The session-expired toast already explains this failure.
      if (!err.isSessionExpired) showToast(apiErrorMessage(err, t, 'usersErrorUpdate'), 'error')
    }
  }

  const handleProjectsChange = async (targetUser, projectIds) => {
    try {
      await updateMutation.mutateAsync({ id: targetUser.id, updates: { project_ids: projectIds } })
      invalidate()
      showToast(t('usersToastProjectsUpdated'), 'success')
    } catch (err) {
      // The session-expired toast already explains this failure.
      if (!err.isSessionExpired) showToast(apiErrorMessage(err, t, 'usersErrorUpdate'), 'error')
    }
  }

  const resetDeleteConfirm = () => {
    clearTimeout(confirmTimerRef.current)
    setConfirmDeleteId(null)
  }

  // First click arms the button; only a second click within the timeout actually deletes.
  const handleDeleteClick = (targetUser) => {
    if (confirmDeleteId === targetUser.id) {
      resetDeleteConfirm()
      handleDelete(targetUser)
      return
    }
    clearTimeout(confirmTimerRef.current)
    setConfirmDeleteId(targetUser.id)
    confirmTimerRef.current = setTimeout(() => setConfirmDeleteId(null), DELETE_CONFIRM_TIMEOUT_MS)
  }

  const handleDelete = async (targetUser) => {
    try {
      await deleteMutation.mutateAsync(targetUser.id)
      invalidate()
      showToast(t('usersToastDeleted'), 'success')
    } catch (err) {
      // The session-expired toast already explains this failure.
      if (!err.isSessionExpired) showToast(apiErrorMessage(err, t, 'usersErrorDelete'), 'error')
    }
  }

  const error = loadError ? translateApiDetail(loadError.detail, t, 'usersErrorLoad') : null

  return (
    <div className="page-screen page-users">
      <PageHeading kicker={t('headerSectionAdministration')} title={t('navUserManagement')} description={t('usersDescription')} />

      {/* Mobile only: the create form is collapsed behind this button (always shown on desktop). */}
      <div className="users-add-toggle d-lg-none mb-4">
        <Button
          type="button"
          variant={createOpen ? 'secondary' : 'primary'}
          aria-expanded={createOpen}
          aria-controls={CREATE_FORM_ID}
          onClick={() => setCreateOpen((open) => !open)}
        >
          {createOpen ? t('usersHideForm') : t('usersAddUser')}
        </Button>
      </div>

      <div id={CREATE_FORM_ID} className={createOpen ? '' : 'd-none d-lg-block'}>
        <Card className="user-create-card mb-6">
          <div className="user-create-heading">
            <div className="user-create-icon" aria-hidden="true">+</div>
            <div>
              <h2 className="mb-1 text-base font-bold text-slate-900">{t('usersCreateTitle')}</h2>
              <p className="mb-0 text-sm text-slate-500">{t('usersCreateCopy')}</p>
            </div>
          </div>
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input name="username" value={form.username} onChange={handleChange} placeholder={t('labelUsername')} aria-label={t('labelUsername')} required />
            <Input name="password" type="password" value={form.password} onChange={handleChange} placeholder={t('labelPassword')} aria-label={t('labelPassword')} required />
            <Input name="full_name" value={form.full_name} onChange={handleChange} placeholder={t('usersFullName')} aria-label={t('usersFullName')} required />
            <Select name="role" value={form.role} onChange={handleChange} aria-label={t('labelRole')}>
              <RoleOptions />
            </Select>
            <ProjectAssignment
              role={form.role}
              selectedIds={form.project_ids}
              onChange={handleCreateProjectsChange}
              idPrefix="create"
            />
            <Button type="submit" disabled={submitting} className="users-create-submit col-span-full sm:col-span-1">
              {submitting ? t('saving') : t('usersCreateSubmit')}
            </Button>
          </form>
        </Card>
      </div>

      <ListState
        loading={loading}
        error={error}
        isEmpty={users.length === 0}
        onRetry={refresh}
        emptyMessage={t('usersEmpty')}
        loadingLabel={t('usersLoading')}
      >
        <div>
        <RecordCardList refreshing={loading} className="d-lg-none">
          {pagination.pageItems.map((u) => (
            <UserCard
              key={u.id}
              user={u}
              isSelf={u.id === currentUser.id}
              isConfirmingDelete={confirmDeleteId === u.id}
              onRoleChange={handleRoleChange}
              onToggleActive={handleToggleActive}
              onDeleteClick={handleDeleteClick}
              onProjectsChange={handleProjectsChange}
            />
          ))}
        </RecordCardList>

        <div className={`d-none d-lg-block ${loading ? 'users-table-refreshing' : ''}`} aria-busy={loading || undefined}>
          <Card className="users-table overflow-x-auto p-0">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr>
                  <th>{t('labelUsername')}</th>
                  <th>{t('usersFullName')}</th>
                  <th>{t('labelRole')}</th>
                  <th>{t('usersColProjects')}</th>
                  <th>{t('usersColStatus')}</th>
                  <th>{t('usersColActions')}</th>
                </tr>
              </thead>
              <tbody>
                {pagination.pageItems.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium text-slate-900">{u.username}</td>
                    <td className="text-slate-600">{u.full_name}</td>
                    <td>
                      <Select
                        size="sm"
                        value={u.role}
                        disabled={u.id === currentUser.id}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        aria-label={t('usersRoleFor', { username: u.username })}
                      >
                        <RoleOptions />
                      </Select>
                    </td>
                    <td className="align-top">
                      {isProjectScopedRole(u.role) ? (
                        <ProjectAssignment
                          role={u.role}
                          selectedIds={u.project_ids ?? []}
                          onChange={(ids) => handleProjectsChange(u, ids)}
                          idPrefix={`row-${u.id}`}
                          showLabel={false}
                        />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td><ActiveBadge isActive={u.is_active} /></td>
                    <td className="space-x-2">
                      <Button
                        variant="warning"
                        size="sm"
                        onClick={() => handleToggleActive(u)}
                        disabled={u.id === currentUser.id}
                      >
                        {u.is_active ? t('usersDeactivate') : t('usersActivate')}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDeleteClick(u)}
                        disabled={u.id === currentUser.id}
                      >
                        {confirmDeleteId === u.id ? t('usersConfirmDelete') : t('usersDelete')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <Pagination pagination={pagination} />
        </div>
      </ListState>
    </div>
  )
}
