import { useMemo, useRef, useState } from 'react';
import { Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ScenarioEventDTO } from '@finance/shared';
import { eventAccent, eventIcon } from './eventMeta';

interface Marker {
  key: string;
  year: number;
  label: string;
  kind: 'today' | 'event' | 'derived' | 'end';
  event?: ScenarioEventDTO;
}

interface TimelineAxisProps {
  startYear: number;
  endYear: number;
  pxPerYear: number;
  events: ScenarioEventDTO[];
  selectedEventId: number | null;
  onSelect: (event: ScenarioEventDTO) => void;
  onYearChange: (eventId: number, year: number) => void;
}

export function TimelineAxis({
  startYear,
  endYear,
  pxPerYear,
  events,
  selectedEventId,
  onSelect,
  onYearChange,
}: TimelineAxisProps) {
  const { t } = useTranslation();
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ eventId: number; year: number } | null>(null);

  const width = Math.max(640, (endYear - startYear + 1) * pxPerYear);

  const markers = useMemo(() => {
    const list: Marker[] = [
      { key: 'today', year: startYear, label: t('timeline.today'), kind: 'today' },
      { key: 'end', year: endYear, label: t('timeline.projectionEnd'), kind: 'end' },
    ];
    for (const event of events) {
      list.push({
        key: `e-${event.id}`,
        year: drag?.eventId === event.id ? drag.year : event.year,
        label: event.title || event.label || t(`plan.eventsTypes.${event.type}`, { defaultValue: event.type }),
        kind: 'event',
        event,
      });
      if (event.type === 'home_purchase' && event.enabled) {
        const p = event.payload as { termYears?: number; termMonths?: number };
        const termYears = p.termYears ?? (p.termMonths != null ? Math.round(p.termMonths / 12) : 0);
        if (termYears > 0) {
          list.push({
            key: `mortgage-end-${event.id}`,
            year: event.year + termYears,
            label: t('timeline.mortgageEnds'),
            kind: 'derived',
          });
        }
      }
    }
    return list.sort((a, b) => a.year - b.year);
  }, [events, startYear, endYear, drag, t]);

  function yearFromClientX(clientX: number): number {
    const el = trackRef.current;
    if (!el) return startYear;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    const year = startYear + Math.round(x / pxPerYear);
    return Math.min(endYear, Math.max(startYear, year));
  }

  function xForYear(year: number): number {
    return (year - startYear) * pxPerYear + pxPerYear / 2;
  }

  return (
    <div
      ref={trackRef}
      style={{
        overflowX: 'auto',
        borderRadius: 12,
        border: '1px solid var(--ant-color-border-secondary, #ece2d5)',
        background: 'var(--ant-color-bg-container, #fffdf9)',
        padding: '28px 16px 72px',
      }}
    >
      <div style={{ position: 'relative', width, height: 120 }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 56,
            height: 3,
            background: 'var(--ant-color-border, #d9d9d9)',
            borderRadius: 2,
          }}
        />
        {Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i).map((year) => (
          <div
            key={year}
            style={{
              position: 'absolute',
              left: xForYear(year),
              top: 48,
              transform: 'translateX(-50%)',
              textAlign: 'center',
            }}
          >
            <div style={{ width: 1, height: 18, background: '#bbb', margin: '0 auto' }} />
            {(year === startYear || year === endYear || year % 5 === 0) && (
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                {year}
              </Typography.Text>
            )}
          </div>
        ))}

        {markers.map((marker) => {
          const left = xForYear(marker.year);
          if (marker.kind !== 'event' || !marker.event) {
            return (
              <div
                key={marker.key}
                style={{
                  position: 'absolute',
                  left,
                  top: marker.kind === 'today' ? 8 : 8,
                  transform: 'translateX(-50%)',
                  textAlign: 'center',
                  pointerEvents: 'none',
                }}
              >
                <Typography.Text style={{ fontSize: 11, fontWeight: 600 }}>{marker.label}</Typography.Text>
              </div>
            );
          }

          const selected = selectedEventId === marker.event.id;
          const accent = eventAccent(marker.event.type);
          const muted = !marker.event.enabled;

          return (
            <div
              key={marker.key}
              onClick={() => onSelect(marker.event!)}
              onPointerDown={(e) => {
                e.preventDefault();
                const eventId = marker.event!.id;
                const target = e.currentTarget;
                target.setPointerCapture(e.pointerId);
                setDrag({ eventId, year: marker.year });

                function onMove(ev: PointerEvent) {
                  setDrag({ eventId, year: yearFromClientX(ev.clientX) });
                }
                function onUp(ev: PointerEvent) {
                  target.releasePointerCapture(ev.pointerId);
                  const year = yearFromClientX(ev.clientX);
                  setDrag(null);
                  if (year !== marker.event!.year) {
                    onYearChange(eventId, year);
                  }
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                }
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
              style={{
                position: 'absolute',
                left,
                top: 68,
                transform: 'translateX(-50%)',
                minWidth: 120,
                maxWidth: 160,
                padding: '8px 10px',
                borderRadius: 10,
                border: `2px solid ${selected ? accent : 'transparent'}`,
                background: muted ? '#f5f5f5' : '#fff',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                cursor: 'grab',
                opacity: muted ? 0.55 : 1,
                userSelect: 'none',
                zIndex: selected || drag?.eventId === marker.event.id ? 2 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: accent, fontSize: 14 }}>
                {eventIcon(marker.event.type)}
                <Typography.Text strong style={{ fontSize: 12 }} ellipsis>
                  {marker.label}
                </Typography.Text>
              </div>
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                {marker.year}
              </Typography.Text>
            </div>
          );
        })}
      </div>
    </div>
  );
}
