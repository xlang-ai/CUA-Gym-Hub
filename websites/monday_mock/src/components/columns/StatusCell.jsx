import React from 'react';
import { useAppContext } from '../../context/AppContext';

export default function StatusCell({ column, item, value, onChange }) {
  const { dispatch } = useAppContext();
  const labels = column.settings?.labels || {};
  const entries = Object.entries(labels);
  const labelIdx = value && typeof value === 'object' ? value.value : value;
  const label = labelIdx !== null && labelIdx !== undefined ? labels[labelIdx] : null;
  const labelText = label?.text || label?.label || '';
  const labelColor = label?.color || '#C4C4C4';

  const handleChange = (event) => {
    const next = event.target.value;
    const parsed = entries.some(([idx]) => String(idx) === next) ? Number(next) : next;
    if (item?.id) {
      dispatch({ type: 'UPDATE_COLUMN_VALUE', payload: { itemId: item.id, columnId: column.id, newValue: parsed } });
    } else {
      onChange?.(parsed);
    }
  };

  return (
    <select
      className="status-cell w-full h-full border-0 outline-none text-center cursor-pointer"
      aria-label={`${column.title}: ${labelText || 'empty'}${item?.name ? ` for ${item.name}` : ''}`}
      data-control-id={`${column.id}-${item?.id || 'cell'}`}
      value={labelIdx === null || labelIdx === undefined ? '' : String(labelIdx)}
      style={{ background: labelColor, color: labelColor === '#333333' ? '#fff' : 'inherit' }}
      onChange={handleChange}
    >
      <option value="">(empty)</option>
      {entries.map(([idx, option]) => (
        <option key={idx} value={idx}>{option.text || option.label || '(empty)'}</option>
      ))}
    </select>
  );
}
