/** QA 工具自检夹具：故意复刻 StatusPage.jsx:252 的 bug 形态，用于验证扫描器不会漏报。 */
import React from 'react';

export default function Broken({ results, state, dispatch }) {
  return (
    <div>
      {results.map((p) => (
        <div
          key={p.id}
          onClick={(id) => dispatch({ type: 'OPEN_POST', postId: id })}
          data-count={(state.comments[id] || []).length}
        />
      ))}
    </div>
  );
}
