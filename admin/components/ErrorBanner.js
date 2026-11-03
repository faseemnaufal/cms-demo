export default function ErrorBanner({ error }) {
  if (!error) return null;
  const details = Array.isArray(error.details) ? error.details : [];
  return (
    <div className="banner error" role="alert">
      {error.message}
      {details.length > 0 && (
        <ul>{details.map((d, i) => <li key={i}><strong>{d.field}</strong> {d.message}</li>)}</ul>
      )}
    </div>
  );
}
