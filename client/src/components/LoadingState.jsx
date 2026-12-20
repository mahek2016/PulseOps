export default function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="state state-loading" role="status">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  )
}
