// Unforgeable object identity within one process. Never serialize these capabilities.
export function vault<T>() {
  const owners = new WeakMap<object, Map<number, T>>();
  function records(key: object) {
    const rows = owners.get(key);
    if (!rows) throw Error('Access denied');
    return rows;
  }
  return {
    open() {
      const key = Object.freeze({});
      owners.set(key, new Map());
      return key;
    },
    insert(key: object, value: T) {
      const rows = records(key);
      if (rows.size >= 20) throw Error('Session limit reached');
      const id = rows.size + 1;
      rows.set(id, structuredClone(value));
      return id;
    },
    read(key: object, id: number) {
      const value = records(key).get(id);
      if (!value) throw Error('Unavailable');
      return structuredClone(value);
    },
    list(key: object) { return structuredClone([...records(key)]); },
    spend(key: object) { records(key); throw Error('Spend disabled'); },
    close(key: object) { owners.delete(key); },
  };
}
