import { useId, useMemo, useState } from "react";
import { searchCities, type City } from "../game/cities";
import { sfx } from "../fx/sound";

interface Props {
  cities: City[];
  onGuess(city: City): void;
}

/**
 * Type a city, pick it from the list, then confirm. Picking and guessing are two steps
 * because there is only one guess per round: a stray tap shouldn't cost a round.
 */
export function GuessInput({ cities, onGuess }: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<City | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const listId = useId();

  const results = useMemo(
    () => (selected ? [] : searchCities(cities, query)),
    [cities, query, selected],
  );
  const showList = open && !selected && query.trim().length > 0;

  function choose(city: City) {
    sfx.select();
    setSelected(city);
    setQuery(city.label);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = results.length;
      if (n) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "Enter" && !selected) {
      e.preventDefault();
      if (results[active]) choose(results[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <form
      className="guess"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected) onGuess(selected);
      }}
    >
      {showList && (
        <ul className="suggestions" id={listId} role="listbox">
          {results.length === 0 && <li className="empty">No matching city</li>}
          {results.map((c, i) => (
            <li
              key={c.label}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? "active" : undefined}
              // Keep focus in the input so the mobile keyboard doesn't flicker.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
              onPointerEnter={() => setActive(i)}
            >
              <span className="city">{c.name}</span>
              {/* The label's tail: "IL" on the US map, "France" on the world map. */}
              <span className="admin">{c.label.slice(c.name.length + 2)}</span>
            </li>
          ))}
        </ul>
      )}
      <input
        type="text"
        value={query}
        placeholder="Type a city…"
        aria-label="Your guess"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint={selected ? "go" : "done"}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected(null);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <button type="submit" className="primary" disabled={!selected}>
        Guess
      </button>
    </form>
  );
}
