import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { copy } from '../copy/it'
import { useData } from '../data/data-context'
import filterStyles from '../expenses/FiltersSheet.module.css'

interface CategoryFilterSheetProps {
  hidden: ReadonlySet<string>
  onChange: (hidden: Set<string>) => void
  onClose: () => void
}

/** Which main categories the charts show. Applied right away. */
export function CategoryFilterSheet({ hidden, onChange, onClose }: CategoryFilterSheetProps) {
  const { mainCategories } = useData()

  function toggle(id: string) {
    const next = new Set(hidden)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(next)
  }

  return (
    <Sheet
      title={copy.analysis.filterTitle}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button block onClick={onClose}>
          {copy.analysis.filterDone}
        </Button>
      }
    >
      <div className={filterStyles.body}>
        <fieldset className={filterStyles.group}>
          <legend className={filterStyles.legend}>{copy.analysis.filter}</legend>
          <p>{copy.analysis.filterHint}</p>
          <div className={filterStyles.inline}>
            <Button variant="ghost" onClick={() => onChange(new Set())}>
              {copy.analysis.selectAll}
            </Button>
            <Button variant="ghost" onClick={() => onChange(new Set(mainCategories.map((c) => c.id)))}>
              {copy.analysis.selectNone}
            </Button>
          </div>
          <ul className={filterStyles.checklist}>
            {mainCategories.map((c) => (
              <li key={c.id}>
                <label className={filterStyles.check}>
                  <input type="checkbox" checked={!hidden.has(c.id)} onChange={() => toggle(c.id)} />
                  <CategoryIcon icon={c.icon} color={c.color} size={32} />
                  <span>{c.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </div>
    </Sheet>
  )
}
