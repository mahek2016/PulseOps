export default function ErrorState({ message, onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <strong>Unable to load data</strong>
      <span>{message}</span>
      {onRetry && <button type="button" className="secondary-button" onClick={onRetry}>Try again</button>}
    </div>
  )
}
