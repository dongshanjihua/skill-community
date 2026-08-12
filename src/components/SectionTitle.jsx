import React from 'react';

export default function SectionTitle({ title, desc, extra, icon }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="ink m-0 flex items-center gap-2 text-lg font-bold sm:text-xl">
          {icon ? <span className="text-mood-cyan">{icon}</span> : null}
          {title}
        </h2>
        {desc ? <p className="sub m-0 mt-1.5 text-sm leading-6">{desc}</p> : null}
      </div>
      {extra ? <div className="shrink-0">{extra}</div> : null}
    </div>
  );
}
