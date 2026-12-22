import Link from "next/link";
import Contents from "./Contents";
import styles from "./privacy.module.css";
import type { ReactNode } from "react";
export default function PolicyArticle({
  title,
  sections,
}: {
  title: string;
  sections: { id: string; title: string; body: ReactNode }[];
}) {
  return (
    <article className={styles.policy}>
      <div className={styles.crumb}>
        <Link href="/">Home</Link> / {title}
      </div>
      <header>
        <h1>BVNS | Kenya | {title}</h1>
        <time dateTime="2026-12-22">Last updated 22 December 2026</time>
      </header>
      <Contents items={sections.map(({ id, title }) => ({ id, title }))} />
      <div className={`${styles.copy} [&_a]:text-[#126d95] [&_a]:underline` }>
        {sections.map(({ id, title, body }, i) => (
          <section id={id} key={id} tabIndex={-1}>
            <h2>
              {i + 1}. {title}
            </h2>
            {body}
          </section>
        ))}
      </div>
    </article>
  );
}
