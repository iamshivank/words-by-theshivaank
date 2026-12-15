import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useIsOwner } from '@/api/auth';
import { usePublicQuotes, useStreak } from '@/api/desk';
import { usePublicStats } from '@/api/entries';
import { usePreferences, useSiteSettings } from '@/api/settings';
import { EASE, Hairline, ThemeToggle, Wordmark } from '@/design';
import { PaperObject } from '@/design/PaperObject';
import { PublicNav } from '@/features/public/PublicShell';
import { formatClock, formatLongDate, HOME_CITY, useNow } from '@/lib/time';
import { Topography } from './Topography';

function RotatingQuote() {
  const { data: quotes } = usePublicQuotes(8);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced || !quotes || quotes.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % quotes.length);
    }, 9000);
    return () => {
      window.clearInterval(timer);
    };
  }, [quotes, reduced]);
  const quote = quotes?.[index];
  const settings = useSiteSettings();
  if (!quote)
    return <p className="max-w-[32ch] font-serif text-h4 font-[300] italic">{settings.tagline}</p>;
  return (
    <div className="relative min-h-[5.5rem] max-w-[46ch]" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.figure
          key={quote.text}
          initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -4, filter: 'blur(4px)' }}
          transition={{ duration: 1.1, ease: EASE }}
        >
          <blockquote className="font-serif text-h4 leading-snug font-[300] text-ink/90 italic">
            “{quote.text}”
          </blockquote>
          <figcaption className="mt-3 meta">
            {quote.author}
            {quote.source && <span className="normal-case"> · {quote.source}</span>}
          </figcaption>
        </motion.figure>
      </AnimatePresence>
    </div>
  );
}

/** Full-viewport opening: photograph (or drifting contours), the wordmark, and an editorial frame. */
export function Hero() {
  const settings = useSiteSettings();
  const prefs = usePreferences();
  const isOwner = useIsOwner();
  const streak = useStreak(isOwner && prefs.showStreakOnLanding);
  const stats = usePublicStats();
  const now = useNow();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);

  // Parallax: the background sinks slower than the page scrolls.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '-12%']);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const fadeIn = (delay: number) => ({
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: 1.2, delay, ease: EASE },
  });
  const image = settings.hero.imageUrl;
  const issue = stats.data?.published ?? 0;
  const hasFlying =
    issue > 0 &&
    prefs.flyingPosts &&
    settings.landing.sections.some((section) => section.enabled && section.id === 'flying');

  return (
    <section ref={ref} className="cover relative isolate flex min-h-svh flex-col overflow-hidden">
      <motion.div
        aria-hidden
        className="absolute inset-0 -z-20 h-[120%]"
        style={reduce ? undefined : { y: bgY }}
      >
        {image ? (
          <img src={image} alt="" className="size-full object-cover" fetchPriority="high" />
        ) : (
          <Topography className="size-full opacity-40" />
        )}
      </motion.div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background: `linear-gradient(180deg, color-mix(in oklab, var(--bg) ${Math.round(settings.hero.overlayDarkness * 70)}%, transparent) 0%, color-mix(in oklab, var(--bg) ${Math.round(settings.hero.overlayDarkness * 100)}%, transparent) 55%, var(--bg) 100%)`,
        }}
      />

      <motion.div
        className="flex flex-1 flex-col px-(--frame) pt-[max(var(--frame),env(safe-area-inset-top))]"
        style={reduce ? undefined : { y: contentY, opacity: fade }}
      >
        <header className="flex flex-col gap-4">
          <motion.div {...fadeIn(0.15)} className="flex items-center justify-between gap-2">
            <div className="hidden items-baseline gap-5 sm:flex">
              <time dateTime={now.toISOString()} className="hidden meta lg:inline">
                {formatLongDate(now)}
              </time>
              <span className="num meta whitespace-nowrap text-ink">
                No. {String(issue).padStart(3, '0')}
              </span>
            </div>
            <div className="flex w-full items-center gap-6 sm:w-auto">
              <span className="hidden meta xl:inline">
                {HOME_CITY} <span className="ml-1 num text-ink">{formatClock(now)}</span>
              </span>
              <PublicNav className="w-full justify-between sm:w-auto" />
              <ThemeToggle className="hidden md:inline-flex" />
            </div>
          </motion.div>
          <Hairline draw="mount" delay={0.2} duration={1.6} />
        </header>

        <div className="flex flex-1 flex-col-reverse items-center justify-center py-6 md:flex-row md:justify-between">
          <Wordmark as="h1" size="hero" animate className="cover-title" />
          <motion.div {...fadeIn(0.3)} className="cover-object">
            <PaperObject model="book" className="w-full" />
          </motion.div>
        </div>

        <footer className="flex flex-col gap-4 pb-[max(var(--frame),env(safe-area-inset-bottom))]">
          <Hairline draw="mount" delay={0.35} duration={1.6} origin="end" />
          <motion.div
            {...fadeIn(0.6)}
            className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
          >
            <RotatingQuote />
            <div className="flex items-center justify-between gap-8 md:items-end">
              {isOwner && (
                <Link to="/desk" className="group flex flex-col items-end gap-1">
                  {prefs.showStreakOnLanding && streak.data && (
                    <span className="num text-h4 text-ink">
                      {streak.data.current}
                      <span className="ml-2 meta">day streak</span>
                    </span>
                  )}
                  <span className="relative meta transition-colors group-hover:text-accent">
                    Enter the Desk
                    <span className="absolute inset-x-0 -bottom-px h-hair origin-left scale-x-0 bg-accent transition-transform duration-700 group-hover:scale-x-100" />
                  </span>
                </Link>
              )}
              <ThemeToggle className="md:hidden" />
              <a
                href={hasFlying ? '#in-flight' : '/writing'}
                className="hidden flex-col items-center gap-3 meta md:flex"
                aria-label={hasFlying ? 'Scroll to the writing' : 'All writing'}
              >
                {hasFlying ? 'Scroll' : 'Writing'}
                <span className="relative h-14 w-hair overflow-hidden bg-hairline">
                  <motion.span
                    className="absolute inset-x-0 h-1/2 bg-accent"
                    animate={reduce ? undefined : { top: ['-50%', '100%'] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: [0.65, 0, 0.35, 1] }}
                  />
                </span>
              </a>
            </div>
          </motion.div>
        </footer>
      </motion.div>
    </section>
  );
}
