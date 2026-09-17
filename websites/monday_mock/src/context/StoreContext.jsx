
    import React, { createContext, useContext, useEffect } from 'react';
    import { useAppContext } from './AppContext';
    import { useLocation } from 'react-router-dom';
    import { serializeCurrentState } from '../utils/mockData';
    import { getInitialState } from '../utils/dataManager';
    import { v4 as uuidv4 } from 'uuid';

    const StoreContext = createContext();

    // The task corpus uses normalized entity maps while this legacy context
    // renders array-based boards. Adapt at the context boundary.
    const toLegacy = (data) => {
      if (Array.isArray(data?.boards)) return data;
      const users = Object.values(data?.users || {});
      const workspaces = Object.values(data?.workspaces || {});
      const columns = Object.values(data?.columns || {});
      const groups = Object.values(data?.groups || {});
      const items = Object.values(data?.items || {});
      const boards = Object.values(data?.boards || {}).map(board => ({
        ...board,
        columns: columns.filter(column => board.columnIds?.includes(column.id)),
        groups: groups.filter(group => board.groupIds?.includes(group.id)),
        items: items.filter(item => item.boardId === board.id).map(item => ({
          ...item,
          columnValues: Object.fromEntries(Object.entries(item.columnValues || {}).map(([id, value]) => [id, value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'value') ? value.value : value]))
        })),
        updates: Object.values(data.updates || {}).filter(update => update.boardId === board.id),
        activities: Object.values(data.activityLog || {}).filter(activity => activity.boardId === board.id)
      }));
      return {
        ...data,
        users,
        workspaces,
        boards,
        currentUser: users.find(user => user.id === data.currentUserId) || users[0]
      };
    };

    export const useStore = () => useContext(StoreContext);

    export const StoreProvider = ({ children }) => {
      // One canonical store owns persistence. The legacy table is only a view adapter;
      // independent providers previously overwrote each other's changes on navigation/reload.
      const { state: canonical, dispatch, sid } = useAppContext();
      const location = useLocation();
      const state = toLegacy(canonical);
      const initialState = toLegacy(getInitialState(sid) || canonical);
      const setState = (updater) => {
        const next = typeof updater === 'function' ? updater(state) : updater;
        dispatch({ type: 'SET_STATE', payload: serializeCurrentState(next) });
      };
      useEffect(() => {
        const boardId = location.pathname.match(/^\/board\/([^/]+)/)?.[1];
        if (boardId && canonical.boards[boardId] && canonical.ui?.activeBoardId !== boardId) {
          dispatch({ type: 'SET_ACTIVE_BOARD', payload: { boardId } });
        }
      }, [location.pathname, canonical.ui?.activeBoardId]);

      // Actions
      const updateItemValue = (boardId, itemId, columnId, value) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          if (boardIndex === -1) return prev;

          const newBoards = [...prev.boards];
          const board = newBoards[boardIndex];
          const itemIndex = board.items.findIndex(i => i.id === itemId);

          if (itemIndex === -1) return prev;

          const newItems = [...board.items];
          newItems[itemIndex] = {
            ...newItems[itemIndex],
            columnValues: {
              ...newItems[itemIndex].columnValues,
              [columnId]: value
            }
          };

          board.items = newItems;

          // Log activity
          const activity = {
            id: uuidv4(),
            type: 'update_value',
            itemId,
            userId: prev.currentUser.id,
            timestamp: new Date().toISOString(),
            details: `Updated column ${columnId}`
          };
          board.activities = [activity, ...(board.activities || [])];

          return { ...prev, boards: newBoards };
        });
      };

      const addItem = (boardId, groupId, name) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          if (boardIndex === -1) return prev;

          const newBoards = [...prev.boards];
          const newItem = {
            id: uuidv4(),
            groupId,
            boardId,
            name: name || 'New Item',
            columnValues: {},
            updates: [],
            subitems: []
          };

          newBoards[boardIndex].items = [...newBoards[boardIndex].items, newItem];

          // Log activity
          const activity = {
            id: uuidv4(),
            type: 'create_item',
            itemId: newItem.id,
            userId: prev.currentUser.id,
            timestamp: new Date().toISOString(),
            details: `Created item "${newItem.name}"`
          };
          newBoards[boardIndex].activities = [activity, ...(newBoards[boardIndex].activities || [])];

          return { ...prev, boards: newBoards };
        });
      };

      const addGroup = (boardId) => {
        setState(prev => {
           const boardIndex = prev.boards.findIndex(b => b.id === boardId);
           if (boardIndex === -1) return prev;

           const newBoards = [...prev.boards];
           const newGroup = {
             id: uuidv4(),
             title: 'New Group',
             color: '#579bfc'
           };

           newBoards[boardIndex].groups = [newGroup, ...newBoards[boardIndex].groups];
           return { ...prev, boards: newBoards };
        });
      };

      const updateState = (updater) => {
        setState(prev => ({ ...prev, ...updater(prev) }));
      };

      const updateItemName = (boardId, itemId, name) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          const newBoards = [...prev.boards];
          const itemIndex = newBoards[boardIndex].items.findIndex(i => i.id === itemId);
          if (itemIndex > -1) {
            newBoards[boardIndex].items[itemIndex].name = name;
          }
          return { ...prev, boards: newBoards };
        });
      };

      const deleteItem = (boardId, itemId) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          const newBoards = [...prev.boards];
          newBoards[boardIndex].items = newBoards[boardIndex].items.filter(i => i.id !== itemId);
          return { ...prev, boards: newBoards };
        });
      };

      const addSubitem = (boardId, itemId, name) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          if (boardIndex === -1) return prev;
          const newBoards = [...prev.boards];
          const itemIndex = newBoards[boardIndex].items.findIndex(i => i.id === itemId);
          if (itemIndex === -1) return prev;
          const subitem = { id: uuidv4(), name, columnValues: {} };
          const item = newBoards[boardIndex].items[itemIndex];
          newBoards[boardIndex].items[itemIndex] = {
            ...item,
            subitems: [...(item.subitems || []), subitem]
          };
          return { ...prev, boards: newBoards };
        });
      };

      const addItemUpdate = (boardId, itemId, update) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          if (boardIndex === -1) return prev;
          const newBoards = [...prev.boards];
          const itemIndex = newBoards[boardIndex].items.findIndex(i => i.id === itemId);
          if (itemIndex === -1) return prev;
          const item = newBoards[boardIndex].items[itemIndex];
          newBoards[boardIndex].items[itemIndex] = {
            ...item,
            updates: [update, ...(item.updates || [])]
          };
          newBoards[boardIndex].activities = [{
            id: uuidv4(),
            type: 'post_update',
            itemId,
            userId: prev.currentUser.id,
            timestamp: new Date().toISOString(),
            details: `Posted an update on "${item.name}"`
          }, ...(newBoards[boardIndex].activities || [])];
          return { ...prev, boards: newBoards };
        });
      };

      const addItemFile = (boardId, itemId, file) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          if (boardIndex === -1) return prev;
          const newBoards = [...prev.boards];
          const itemIndex = newBoards[boardIndex].items.findIndex(i => i.id === itemId);
          if (itemIndex === -1) return prev;
          const item = newBoards[boardIndex].items[itemIndex];
          newBoards[boardIndex].items[itemIndex] = {
            ...item,
            files: [...(item.files || []), file]
          };
          return { ...prev, boards: newBoards };
        });
      };

      const moveItem = (boardId, itemId, newGroupId) => {
        setState(prev => {
          const boardIndex = prev.boards.findIndex(b => b.id === boardId);
          const newBoards = [...prev.boards];
          const itemIndex = newBoards[boardIndex].items.findIndex(i => i.id === itemId);
          if (itemIndex > -1) {
            newBoards[boardIndex].items[itemIndex].groupId = newGroupId;
          }
          return { ...prev, boards: newBoards };
        });
      };

      const getStateDiff = () => {
        const initial = initialState;
        return {
          boardsCount: (state?.boards?.length || 0) - (initial.boards?.length || 0),
          itemsCount: (state?.boards?.reduce((acc, b) => acc + b.items.length, 0) || 0) - (initial.boards?.reduce((acc, b) => acc + b.items.length, 0) || 0)
        };
      };

      return (
        <StoreContext.Provider value={{
          state,
          initialState,
          updateItemValue,
          updateState,
          addItem,
          addGroup,
          updateItemName,
          deleteItem,
          moveItem,
          addSubitem,
          addItemUpdate,
          addItemFile,
          getStateDiff
        }}>
          {children}
        </StoreContext.Provider>
      );
    };
