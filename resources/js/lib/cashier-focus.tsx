import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

const CashierFocusContext = createContext({
    focused: false,
    setFocused: (_value: boolean) => {},
});

export function CashierFocusProvider({ children }: { children: ReactNode }) {
    const [focused, setFocused] = useState(false);
    return (
        <CashierFocusContext.Provider value={{ focused, setFocused }}>
            {children}
        </CashierFocusContext.Provider>
    );
}
export function useCashierFocus() {
    return useContext(CashierFocusContext);
}
