export default function AlertBadge({ count }) {
  if (!count || count === 0) return null
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        background: '#ef4444',
        color: '#fff',
        fontSize: 11,
        fontWeight: 700,
        padding: '0 5px',
        marginLeft: 6,
      }}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
