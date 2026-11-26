export default function BookmarkButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? '북마크 해제' : '북마크'}
      title={on ? '북마크 해제' : '북마크'}
      className={`text-xl leading-none ${on ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}`}
    >
      {on ? '★' : '☆'}
    </button>
  )
}
