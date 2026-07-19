import { useEffect, useState } from 'react';
import { Button, List, Spin, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ScenarioEventDTO } from '@finance/shared';
import { useSeedOnboardingTimeline } from '../../api/plan';
import { eventAccent, eventIcon } from '../timeline/eventMeta';
import { EventDetailDrawer } from '../timeline/EventDetailDrawer';

export function OnboardingTimelineStep() {
  const { t } = useTranslation();
  const seed = useSeedOnboardingTimeline();
  const [selected, setSelected] = useState<ScenarioEventDTO | null>(null);

  useEffect(() => {
    if (!seed.data && !seed.isPending && !seed.isError) {
      seed.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once on mount
  }, []);

  const scenario = seed.data;
  const allEvents = scenario?.events ?? [];
  const seeded = allEvents.filter(
    (e) => (e.payload as { seededBy?: string }).seededBy === 'onboarding',
  );
  const events =
    seeded.length > 0
      ? seeded
      : allEvents.filter((e) => e.type === 'marriage' || e.type === 'income_change');

  if (seed.isPending || !scenario) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
        {t('onboarding.timelineHint')}
      </Typography.Paragraph>
      <List
        dataSource={events}
        locale={{ emptyText: t('timeline.empty') }}
        renderItem={(event) => (
          <List.Item
            actions={[
              <Button key="edit" type="link" onClick={() => setSelected(event)}>
                {t('common.edit')}
              </Button>,
            ]}
          >
            <List.Item.Meta
              avatar={
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: `${eventAccent(event.type)}22`,
                    color: eventAccent(event.type),
                  }}
                >
                  {eventIcon(event.type)}
                </span>
              }
              title={event.title || event.label || t(`plan.eventsTypes.${event.type}`)}
              description={`${event.year}${event.description ? ` — ${event.description}` : ''}`}
            />
          </List.Item>
        )}
      />
      <EventDetailDrawer
        open={selected != null}
        scenarioId={scenario.id}
        event={selected}
        members={scenario.members}
        currency={scenario.assumptions.displayCurrency}
        onClose={() => {
          setSelected(null);
          seed.mutate();
        }}
      />
    </div>
  );
}
