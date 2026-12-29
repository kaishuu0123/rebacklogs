import { createContext, useContext } from 'react';

// いま開いているプロジェクトで、自分にできること。出し分けに使う(判定はサーバーがする)
export interface Access {
  canWrite: boolean;
  canAdmin: boolean;
  userId: number;
}

export const NO_ACCESS: Access = {
  canWrite: false,
  canAdmin: false,
  userId: 0,
};

export const AccessContext = createContext<Access>(NO_ACCESS);

export const useAccess = () => useContext(AccessContext);
