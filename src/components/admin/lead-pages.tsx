import { intake, type Service } from "@/lib/intake";
export function LeadPages() {
  return <section className="studio-panel"><h2>Landing pages</h2><p className="studio-hint">Each form tags its source and routes the inquiry to its pipeline.</p>
    <div className="entry-grid">{(Object.keys(intake) as Service[]).map(key=><a key={key} className="entry-card" href={"/request/"+key}><small>{intake[key].brand}</small><strong>{intake[key].title}</strong><span>Open form ↗</span></a>)}</div>
  </section>;
}
