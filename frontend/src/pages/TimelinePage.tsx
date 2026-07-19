import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Select, Slider, Space, Typography, Empty, Spin } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { ScenarioEventDTO } from '@finance/shared';
import {
  useBaselinePlan,
  useProjection,
  useScenario,
  useScenarios,
  useUpdateEvent,
} from '../api/plan';
import { TimelineAxis } from '../components/timeline/TimelineAxis';
import { AddEventModal } from '../components/timeline/AddEventModal';
import { EventDetailDrawer } from '../components/timeline/EventDetailDrawer';

export function TimelinePage() {
  const { t } = useTranslation();
  const { data: baseline, isLoading: baselineLoading } = useBaselinePlan();
  const { data: summaries = [] } = useScenarios();
  const [selectedId, setSelectedId] = useState<number | undefined>();
  const [pxPerYear, setPxPerYear] = useState(48);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<ScenarioEventDTO | null>(null);
  const dragTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (selectedId == null && baseline) {
      setSelectedId(baseline.id);
    }
  }, [baseline, selectedId]);

  const { data: scenario, isLoading: scenarioLoading } = useScenario(selectedId);
  const { data: projection, refetch: refetchProjection } = useProjection(selectedId);
  const updateEvent = useUpdateEvent();

  const startYear = new Date().getFullYear();
  const endYear = useMemo(() => {
    if (!projection?.years.length) {
      return startYear + 40;
    }
    return projection.years[projection.years.length - 1]!.year;
  }, [projection, startYear]);

  function handleYearChange(eventId: number, year: number) {
    if (selectedId == null) return;
    updateEvent.mutate(
      { scenarioId: selectedId, eventId, input: { year } },
      {
        onSuccess: () => {
          if (dragTimer.current) clearTimeout(dragTimer.current);
          dragTimer.current = setTimeout(() => {
            void refetchProjection();
          }, 300);
        },
      },
    );
    setSelectedEvent((prev) => (prev?.id === eventId ? { ...prev, year } : prev));
  }

  if (baselineLoading || scenarioLoading || !scenario) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const events = scenario.events;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {t('timeline.title')}
          </Typography.Title>
          <Typography.Text type="secondary">{t('timeline.subtitle')}</Typography.Text>
        </div>
        <Space wrap>
          <Select
            style={{ minWidth: 200 }}
            value={selectedId}
            options={summaries.map((s) => ({
              value: s.id,
              label: s.isBaseline ? `${s.name} (${t('common.base')})` : s.name,
            }))}
            onChange={setSelectedId}
          />
          <div style={{ width: 160 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('timeline.zoom')}
            </Typography.Text>
            <Slider min={28} max={96} value={pxPerYear} onChange={setPxPerYear} tooltip={{ open: false }} />
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
            {t('timeline.addEvent')}
          </Button>
        </Space>
      </div>

      <Card styles={{ body: { padding: 12 } }}>
        {events.length === 0 ? (
          <Empty description={t('timeline.empty')} style={{ padding: 40 }}>
            <Button type="primary" onClick={() => setAddOpen(true)}>
              {t('timeline.addEvent')}
            </Button>
          </Empty>
        ) : (
          <TimelineAxis
            startYear={startYear}
            endYear={endYear}
            pxPerYear={pxPerYear}
            events={events}
            selectedEventId={selectedEvent?.id ?? null}
            onSelect={setSelectedEvent}
            onYearChange={handleYearChange}
          />
        )}
      </Card>

      <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 13 }}>
        {t('timeline.dragHelp')}
      </Typography.Paragraph>

      <AddEventModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        scenarioId={scenario.id}
        members={scenario.members}
        currency={scenario.assumptions.displayCurrency}
      />
      <EventDetailDrawer
        open={!!selectedEvent}
        event={selectedEvent}
        scenarioId={scenario.id}
        members={scenario.members}
        currency={scenario.assumptions.displayCurrency}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
}
