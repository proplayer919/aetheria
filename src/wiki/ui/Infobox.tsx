import { Link } from "react-router-dom";
import type { InfoboxRow } from "../content/types";

export function Infobox({ rows }: { rows: InfoboxRow[] }) {
  if (rows.length === 0) return null;

  return (
    <aside className="article-infobox" aria-label="Article facts">
      <table>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>
                {row.link ? <Link to={`/wiki/${row.link.path}`}>{row.link.title}</Link> : row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </aside>
  );
}
