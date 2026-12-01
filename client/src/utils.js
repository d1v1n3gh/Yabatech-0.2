export const pad = (n) => String(n).padStart(2, '0');

// 754 -> "12:34"
export const formatClock = (totalSeconds) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

// 754 -> "12m 34s"
export const formatDuration = (totalSeconds) => {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (!m) return `${sec}s`;
  return sec ? `${m}m ${sec}s` : `${m}m`;
};

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (d) =>
  new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const LETTERS = ['A', 'B', 'C', 'D'];
export const LEVELS = ['ND1', 'ND2', 'HND1', 'HND2'];
export const SEMESTERS = ['First', 'Second'];
