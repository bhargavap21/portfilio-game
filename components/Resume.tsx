import { profile } from "@/lib/content";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rs-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Item(props: { heading: string; sub?: string; dates?: string; meta?: string; bullets: string[] }) {
  return (
    <article className="rs-item">
      <header>
        <div>
          <h3>{props.heading}</h3>
          {props.sub && <p className="rs-sub">{props.sub}</p>}
        </div>
        <div className="rs-right">
          {props.dates && <p>{props.dates}</p>}
          {props.meta && <p className="rs-meta">{props.meta}</p>}
        </div>
      </header>
      <ul>
        {props.bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </article>
  );
}

export default function Resume() {
  const { identity } = profile;
  return (
    <div className="resume">
      <header className="rs-top">
        <h1>{identity.name}</h1>
        <p className="rs-tag">{identity.tagline}</p>
        <p className="rs-links">
          {identity.location}
          {identity.links.map((l) => (
            <span key={l.url}>
              {" · "}
              <a href={l.url} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            </span>
          ))}
        </p>
      </header>
      <Section title="Experience">
        {profile.experience.map((e) => (
          <Item key={e.id} heading={e.org} sub={e.role} dates={e.dates} meta={e.location} bullets={e.bullets} />
        ))}
      </Section>
      <Section title="Projects">
        {profile.projects.map((p) => (
          <Item key={p.id} heading={`${p.name}: ${p.subtitle}`} sub={p.stack.join(" · ")} dates={p.dates} bullets={p.bullets} />
        ))}
      </Section>
      <Section title="Leadership">
        {profile.leadership.map((l) => (
          <Item key={l.id} heading={l.org} sub={l.role} dates={l.dates} bullets={l.bullets} />
        ))}
      </Section>
      <Section title="Education">
        {profile.education.map((e) => (
          <Item key={e.id} heading={e.school} sub={e.degree} dates={e.dates} meta={e.detail} bullets={e.bullets} />
        ))}
      </Section>
      <Section title="Skills">
        <dl className="rs-skills">
          {profile.skills.map((s) => (
            <div key={s.group}>
              <dt>{s.group}</dt>
              <dd>{s.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
