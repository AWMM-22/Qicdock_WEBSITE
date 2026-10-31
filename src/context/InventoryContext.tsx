import React, { createContext, useContext, useEffect, useState } from 'react';

type InventoryContextType = {
  inventory: Record<string, boolean>;
  isSoldOut: (productId: string) => boolean;
  refreshInventory: () => Promise<void>;
};

const InventoryContext = createContext<InventoryContextType>({
  inventory: {},
  isSoldOut: () => false,
  refreshInventory: async () => {},
});

export const useInventory = () => useContext(InventoryContext);

const INVENTORY_CACHE_KEY = 'qic_inventory_status';

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [inventory, setInventory] = useState<Record<string, boolean>>(() => {
    try {
      const cached = localStorage.getItem(INVENTORY_CACHE_KEY);
      return cached ? JSON.parse(cached) : {};
    } catch {
      return {};
    }
  });

  const refreshInventory = async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      
      const res = await fetch('/api/inventory', { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        setInventory(data);
        try {
          localStorage.setItem(INVENTORY_CACHE_KEY, JSON.stringify(data));
        } catch {
          // ignore localStorage errors
        }
      }
    } catch {
      // Graceful offline fallback: rely on initialized state/localStorage
    }
  };

  useEffect(() => {
    refreshInventory();
    const handleFocus = () => refreshInventory();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === INVENTORY_CACHE_KEY && e.newValue) {
        try {
          setInventory(JSON.parse(e.newValue));
        } catch {}
      }
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const isSoldOut = (productId: string) => {
    if (!productId) return false;
    if (inventory[productId]) return true;

    const aliasGroups: string[][] = [
      ['car-combo-5in1', 'five-in-one-combo', '5-in-1-combo'],
      ['car-combo-3in1', 'car-combo'],
      ['home-office-combo', 'ho-combo', 'home-office'],
      ['swift', 'swift-2024'],
      ['vehicle-specific-3xo', 'vehicle-specific']
    ];
    for (const group of aliasGroups) {
      if (group.includes(productId)) {
        return group.some((alias) => !!inventory[alias]);
      }
    }
    return false;
  };

  return (
    <InventoryContext.Provider value={{ inventory, isSoldOut, refreshInventory }}>
      {children}
    </InventoryContext.Provider>
  );
};
