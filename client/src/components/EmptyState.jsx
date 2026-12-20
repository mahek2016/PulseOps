export default function EmptyState({ title = 'Nothing here yet', message }) {
  return (
    <div className="state state-empty">
      <strong>{title}</strong>
      {message && <span>{message}</span>}
    </div>
  )
}
