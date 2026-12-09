import { BurndownTrackerSchema, DailyBurndownLog, SprintData } from '../types';

/**
 * Downloads a live SVG element as a crisp, high-resolution PNG image
 * using an off-screen HTML5 Canvas.
 */
export function downloadSvgAsPng(
  svgElement: SVGSVGElement,
  filename: string,
  title: string = 'Sprint Burndown Chart',
  subtitle: string = 'Lifestyle & Career Optimization Station'
) {
  try {
    const isDark = document.documentElement.classList.contains('dark') ||
      document.documentElement.getAttribute('data-theme') === 'dark';

    // Clone SVG to avoid modifying the displayed DOM
    const clonedSvg = svgElement.cloneNode(true) as SVGSVGElement;
    clonedSvg.setAttribute('width', '1600');
    clonedSvg.setAttribute('height', '900');

    const svgXml = new XMLSerializer().serializeToString(clonedSvg);
    const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const width = 1600;
      const height = 900;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }

      // Background
      ctx.fillStyle = isDark ? '#191919' : '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // Header Banner
      ctx.fillStyle = isDark ? '#222222' : '#f8f8f7';
      ctx.fillRect(0, 0, width, 90);
      ctx.strokeStyle = isDark ? '#2e2e2e' : '#e3e2e0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 90);
      ctx.lineTo(width, 90);
      ctx.stroke();

      // Header Text
      ctx.fillStyle = isDark ? '#e6e6e5' : '#37352f';
      ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(title, 40, 52);

      ctx.fillStyle = isDark ? '#9b9a97' : '#787774';
      ctx.font = '16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(`${subtitle} • Generated: ${new Date().toLocaleDateString()}`, 40, 78);

      // Draw SVG Chart
      ctx.drawImage(img, 40, 110, width - 80, height - 150);

      // Footer Watermark
      ctx.fillStyle = isDark ? '#666666' : '#999999';
      ctx.font = '14px monospace';
      ctx.fillText('1 Burst = 45 Minutes Deep Work • Ecomachian Life Station Tracking', 40, height - 20);

      // Convert to PNG and Trigger Download
      const pngUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = filename.endsWith('.png') ? filename : `${filename}.png`;
      downloadLink.href = pngUrl;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      URL.revokeObjectURL(url);
    };

    img.src = url;
  } catch (err) {
    console.error('Failed to export burndown as PNG:', err);
  }
}

/**
 * Downloads a live SVG element as an independent, scalable .svg file
 */
export function downloadSvgAsSvg(svgElement: SVGSVGElement, filename: string) {
  try {
    const svgXml = new XMLSerializer().serializeToString(svgElement);
    const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const downloadLink = document.createElement('a');
    downloadLink.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
    downloadLink.href = url;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Failed to export burndown as SVG:', err);
  }
}

/**
 * Exports sprint daily logs as a CSV file for spreadsheets (Excel, Sheets)
 */
export function downloadBurndownCsv(sprint: SprintData, filename: string) {
  try {
    const headers = [
      'Date',
      'Sprint_ID',
      'Bursts_Completed',
      'Bursts_Remaining',
      'Tasks_Completed',
      'Tasks_Remaining',
      'Deep_Work_Minutes',
      'Break_Minutes',
      'Reward_Awarded',
      'Daily_Notes'
    ];

    const rows = sprint.daily_log.map((log: DailyBurndownLog) => [
      log.date,
      sprint.sprint_id,
      log.bursts_completed.toString(),
      log.bursts_remaining.toString(),
      log.tasks_completed.toString(),
      log.tasks_remaining.toString(),
      (log.deep_work_minutes || log.bursts_completed * 45).toString(),
      (log.break_minutes || 0).toString(),
      `"${(log.reward_awarded || '').replace(/"/g, '""')}"`,
      `"${(log.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Failed to export burndown CSV:', err);
  }
}

/**
 * Downloads the complete burndown-tracker.json schema
 */
export function downloadBurndownJson(burndown: BurndownTrackerSchema, filename: string = 'burndown-tracker.json') {
  try {
    const jsonStr = JSON.stringify(burndown, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Failed to export burndown JSON:', err);
  }
}
