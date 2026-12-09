'use client';

import {
  Children,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { cx } from '@/lib/cx';

import { Icon } from './Icon';

interface CarouselProps {
  label: string;
  /** Milliseconds between slides. */
  autoplay?: number;
  /** `quotes` centres the controls between the arrows; `default` lists arrows, play button, dots. */
  controls?: 'default' | 'center';
  showStatus?: boolean;
  className?: string;
  /** Class of each slide frame (it sets the slide width: pillar, init, v-slide, quotes__slide). */
  slideClassName: string;
  children: ReactNode;
}

/** Automatic carousel: pausable, swipeable, with dots and arrow buttons. Slides are children. */
export function Carousel({
  label,
  autoplay = 6500,
  controls = 'default',
  showStatus = false,
  className = '',
  slideClassName,
  children,
}: CarouselProps) {
  const slides = Children.toArray(children);
  const root = useRef<HTMLDivElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [perView, setPerView] = useState(1);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const maxIndex = Math.max(0, slides.length - perView);
  const playing = !userPaused && !hoverPaused && slides.length > 1;

  const go = useCallback(
    (next: number) => {
      setIndex(next > maxIndex ? 0 : next < 0 ? maxIndex : next);
    },
    [maxIndex],
  );

  // Respect reduced motion: start paused.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setUserPaused(true);
  }, []);

  // How many slides fit, measured from the first slide's width.
  useEffect(() => {
    const measure = () => {
      const first = track.current?.firstElementChild as HTMLElement | null;
      const box = viewport.current;
      if (!first || !box) return;
      const w = first.getBoundingClientRect().width;
      setPerView(Math.max(1, Math.round(box.getBoundingClientRect().width / Math.max(1, w))));
    };
    measure();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 150);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [slides.length]);

  const current = Math.min(index, maxIndex);

  // Slide the track to the current slide.
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const first = t.children[0] as HTMLElement | undefined;
    const target = t.children[current] as HTMLElement | undefined;
    const offset = first && target ? target.offsetLeft - first.offsetLeft : 0;
    t.style.transform = `translate3d(${-offset}px,0,0)`;
  }, [current, perView]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      go(current + 1);
    }, autoplay);
    return () => {
      clearInterval(timer);
    };
  }, [playing, current, go, autoplay]);

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') go(current + 1);
    else if (event.key === 'ArrowLeft') go(current - 1);
  };

  const arrowPrev = (
    <button
      className="ctrl"
      type="button"
      aria-label="Previous"
      onClick={() => {
        go(current - 1);
      }}
    >
      <Icon name="arrowLeft" />
    </button>
  );
  const arrowNext = (
    <button
      className="ctrl"
      type="button"
      aria-label="Next"
      onClick={() => {
        go(current + 1);
      }}
    >
      <Icon name="arrow" />
    </button>
  );
  const play = (
    <button
      className="ctrl"
      type="button"
      aria-label={userPaused ? 'Play automatic rotation' : 'Pause automatic rotation'}
      onClick={() => {
        setUserPaused((paused) => !paused);
      }}
    >
      <Icon name={userPaused ? 'play' : 'pause'} />
    </button>
  );
  const dots = (
    <div className="dots">
      {Array.from({ length: maxIndex + 1 }, (_, k) => (
        <button
          key={k}
          type="button"
          className="dot"
          aria-label={`Show slide ${k + 1}`}
          aria-current={k === current ? 'true' : 'false'}
          onClick={() => {
            go(k);
          }}
        />
      ))}
    </div>
  );

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- pauses while hovered or focused; arrow keys move between slides
    <div
      ref={root}
      className={`carousel ${className}`.trim()}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => {
        setHoverPaused(true);
      }}
      onMouseLeave={() => {
        setHoverPaused(false);
      }}
      onFocus={() => {
        setHoverPaused(true);
      }}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget)) setHoverPaused(false);
      }}
      onKeyDown={onKey}
    >
      <div
        className="carousel__viewport"
        ref={viewport}
        aria-live={playing ? 'off' : 'polite'}
        onPointerDown={(event) => {
          swipe.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(current + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="carousel__track" ref={track}>
          {slides.map((slide, k) => {
            const visible = k >= current && k < current + perView;
            return (
              <div
                key={k}
                role="group"
                aria-roledescription="slide"
                aria-label={`${k + 1} of ${slides.length}`}
                aria-hidden={visible ? 'false' : 'true'}
                inert={visible ? undefined : true}
                className={cx(slideClassName, visible && 'is-active')}
              >
                {slide}
              </div>
            );
          })}
        </div>
      </div>
      <div
        className={cx('carousel__controls', controls === 'center' && 'carousel__controls--center')}
      >
        {controls === 'center' ? (
          <>
            {arrowPrev}
            {dots}
            {play}
            {arrowNext}
          </>
        ) : (
          <>
            {arrowPrev}
            {arrowNext}
            {play}
            {dots}
            {showStatus ? (
              <span className="carousel__status">
                {current + 1} / {maxIndex + 1}
              </span>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
