import React, { useEffect } from 'react';
import { useGetDictionaryQuery } from '../../../features/api/apiSlice';

/**
 * Tiny render-prop helper that subscribes to a dictionary via RTK
 * Query and pushes the loaded items to the parent through `onLoaded`.
 * Renders nothing visible — its only job is to participate in the RTK
 * Query cache so that the cache deduplicates across multiple FK
 * columns referencing the same dictionary (e.g. several sections all
 * pointing at "countries").
 *
 * Kept as a separate component (instead of a hook called in a loop)
 * because hooks-in-loops would break the rules-of-hooks the moment the
 * column list changes.
 */
const FkOptionsLoader = ({ apiKey, onLoaded }) => {
  const { data } = useGetDictionaryQuery(apiKey);
  useEffect(() => {
    if (data?.items) onLoaded(data.items);
    // We deliberately omit `onLoaded` from deps — the parent recreates
    // it on every render but its identity is irrelevant; we just want
    // to fire when the *data* changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  return null;
};

export default FkOptionsLoader;
