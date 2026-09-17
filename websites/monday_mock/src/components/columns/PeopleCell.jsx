import React from 'react';
import { useAppContext } from '../../context/AppContext';

export default function PeopleCell({ column, item, value, onChange }) {
  const { state, dispatch } = useAppContext();
  const rawValue = value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'value') ? value.value : value;
  const selectedIds = Array.isArray(rawValue) ? rawValue : (rawValue ? [rawValue] : []);
  const users = state.users;

  const handleChange = (event) => {
    const userId = event.target.value;
    const newValue = userId ? [userId] : [];
    if (item?.id) {
      dispatch({ type: 'UPDATE_COLUMN_VALUE', payload: { itemId: item.id, columnId: column.id, newValue } });
    } else {
      onChange?.(newValue);
    }
  };

  return (
    <select
      className="people-cell w-full h-full border-0 outline-none text-center cursor-pointer"
      aria-label={`${column?.title || 'Assignee'}${item?.name ? ` for ${item.name}` : ''}`}
      data-control-id={`${column?.id || 'people'}-${item?.id || 'cell'}`}
      value={selectedIds[0] || ''}
      onChange={handleChange}
    >
      <option value="">(unassigned)</option>
      {Object.values(users || {}).map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
    </select>
  );
}
