import React from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { BodyText, SubtitleText } from './ui';

export interface BarChartDatum {
  label: string;
  value: number;
  secondaryValue?: number;
}

export function SimpleBarChart({
  data,
  emptyLabel = 'Not enough data yet',
  primaryLabel = 'Primary',
  secondaryLabel,
  height = 180,
}: {
  data: BarChartDatum[];
  emptyLabel?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  height?: number;
}) {
  const { theme } = useTheme();

  if (!data || data.length === 0) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
        <BodyText muted>{emptyLabel}</BodyText>
      </View>
    );
  }

  const visibleData = data.slice(0, 6);
  const maxVal = Math.max(
    1,
    ...visibleData.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );

  const chartWidth = 320;
  const topPad = 14;
  const plotHeight = height - 36;
  const slotWidth = chartWidth / visibleData.length;
  const hasSecondary = visibleData.some((d) => typeof d.secondaryValue === 'number');

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = topPad + (plotHeight - topPad) * (1 - frac);
          return (
            <Line
              key={frac}
              x1={0}
              y1={y}
              x2={chartWidth}
              y2={y}
              stroke={theme.colors.border}
              strokeWidth={0.7}
              strokeDasharray="3,3"
            />
          );
        })}

        {visibleData.map((item, idx) => {
          const barW = Math.min(24, hasSecondary ? slotWidth * 0.28 : slotWidth * 0.5);
          const groupW = hasSecondary ? barW * 2 + 4 : barW;
          const xBase = idx * slotWidth + (slotWidth - groupW) / 2;

          const h1 = Math.max(3, (item.value / maxVal) * (plotHeight - topPad - 4));
          const y1 = plotHeight - h1;

          const h2 =
            hasSecondary && item.secondaryValue !== undefined
              ? Math.max(3, (item.secondaryValue / maxVal) * (plotHeight - topPad - 4))
              : 0;
          const y2 = plotHeight - h2;

          return (
            <G key={`${item.label}-${idx}`}>
              <Rect
                x={xBase}
                y={y1}
                width={barW}
                height={h1}
                rx={4}
                fill={theme.colors.primary}
              />
              {hasSecondary ? (
                <Rect
                  x={xBase + barW + 4}
                  y={y2}
                  width={barW}
                  height={h2}
                  rx={4}
                  fill={theme.colors.accent}
                />
              ) : null}
              <SvgText
                x={idx * slotWidth + slotWidth / 2}
                y={height - 10}
                fontSize={10}
                fill={theme.colors.textSecondary}
                textAnchor="middle"
              >
                {item.label.length > 7 ? `${item.label.slice(0, 6)}…` : item.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: theme.colors.primary }} />
          <SubtitleText small>{primaryLabel}</SubtitleText>
        </View>
        {hasSecondary && secondaryLabel ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: theme.colors.accent }} />
            <SubtitleText small>{secondaryLabel}</SubtitleText>
          </View>
        ) : null}
      </View>
    </View>
  );
}
