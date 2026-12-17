"use client";
import { useState, useEffect } from "react";
import styles from "./privacy.module.css";

export default function Contents({
  items,
}: {
  items: { id: string; title: string }[];
}) {
  const [active, setActive] = useState(items[0].id);
  useEffect(() => {
    const sections = items.map(({ id }) => document.getElementById(id));
    function update() {
      let index = 0;
      sections.forEach((s, i) => {
        if (s && s.getBoundingClientRect().top <= 90) index = i;
      });
      if (
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2
      )
        index = items.length - 1;
      setActive(items[index].id);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);
  const list = (
    <ol>
      {items.map(({ id, title }, i) => (
        <li key={id}>
          <a
            href={"#" + id}
            aria-current={id === active ? "location" : undefined}
            onClick={(e) => {
              const menu = e.currentTarget.closest("details");
              if (menu) menu.open = false;
            }}
          >
            {i + 1}. {title}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <nav aria-label="Privacy policy sections" className={styles.contents}>
      <div>{list}</div>
      <details>
        <summary>On this page</summary>
        {list}
      </details>
    </nav>
  );
}
