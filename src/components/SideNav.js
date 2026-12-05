import React, { useCallback, useEffect, useRef, useState } from 'react';

// 見出しが入れ物の上端からこの距離までに来たら「いま読んでいる項目」とみなす
const ACTIVE_OFFSET_PX = 48;
// 目次から移ったときのスクロールが止まったとみなすまでの時間
const SCROLL_SETTLE_MS = 200;

/**
 * 長い画面の左に置く目次。押すとその項目まで移り、いま見えている項目を目立たせる。
 * items: [{ id, label, meta?, level?, marker? }]（id は移動先の要素の id。level が 2 なら一段下げて表示。
 *   marker は名前の左に出す色の目印。名前でも分かるので、読み上げない）
 * scrollContainerRef: 項目が並んでいる、スクロールする要素
 */
const SideNav = ({ label, items, scrollContainerRef }) => {
  const [activeId, setActiveId] = useState(items[0]?.id);
  // 目次から移っている間は、押した項目を選んだままにする。
  // 短い最後の項目などは上端まで届かず、位置から判定すると1つ前の項目になってしまうため
  const pinnedRef = useRef({ id: null, timer: null });

  const updateActive = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const pinned = pinnedRef.current;
    if (pinned.id) {
      clearTimeout(pinned.timer);
      pinned.timer = setTimeout(() => { pinned.id = null; }, SCROLL_SETTLE_MS);
      return;
    }
    const containerTop = container.getBoundingClientRect().top;
    // 最後まで読み進めたら、短くて上端まで届かない最後の項目を選ぶ
    const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 2;
    let current = items[0]?.id;
    items.forEach(item => {
      const element = document.getElementById(item.id);
      if (element && element.getBoundingClientRect().top - containerTop <= ACTIVE_OFFSET_PX) current = item.id;
    });
    setActiveId(atBottom ? items[items.length - 1]?.id : current);
  }, [items, scrollContainerRef]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return undefined;
    updateActive();
    container.addEventListener('scroll', updateActive, { passive: true });
    return () => {
      container.removeEventListener('scroll', updateActive);
      clearTimeout(pinnedRef.current.timer);
    };
  }, [scrollContainerRef, updateActive]);

  // 目次の中でも、いま読んでいる項目が見える位置に来るようにする（項目が多いときに目次の外に出ないように）
  useEffect(() => {
    document.querySelector(`.side-nav [data-nav-id="${activeId}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId]);

  const jumpTo = (event, id) => {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // キーボードや読み上げでも、移った先から続けて読めるようにする
    target.focus({ preventScroll: true });
    // すでにその位置にいてスクロールが起きないときも、固定がいつまでも残らないようにする
    const pinned = pinnedRef.current;
    clearTimeout(pinned.timer);
    pinned.id = id;
    pinned.timer = setTimeout(() => { pinned.id = null; }, SCROLL_SETTLE_MS * 3);
    setActiveId(id);
  };

  return (
    <nav className="side-nav" aria-label={label}>
      <ul>
        {items.map(item => (
          <li key={item.id} className={item.level === 2 ? 'is-nested' : undefined}>
            <a
              href={`#${item.id}`}
              data-nav-id={item.id}
              aria-current={item.id === activeId ? 'location' : undefined}
              onClick={(event) => jumpTo(event, item.id)}
            >
              <span className="side-nav-label">
                {item.marker && <span className="side-nav-marker" style={{ background: item.marker }} aria-hidden="true" />}
                {item.label}
              </span>
              {/* 読み上げで名前と補足が続いて聞こえないよう、区切りを入れる */}
              {item.meta && <span className="side-nav-meta"><span className="visually-hidden">、</span>{item.meta}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default SideNav;
