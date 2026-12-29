import { create } from 'zustand';

interface ModalStore {
    isOpen: boolean;
    onOpen: () => void;
    onClose: () => void;
}

const createModal = () => create<ModalStore>((set) => ({
    isOpen: false,
    onOpen: () => set({ isOpen: true }),
    onClose: () => set({ isOpen: false }),
}));

// One per popup, so any button on the site can open it
export const useLogInModal = createModal();
export const useRegisterModal = createModal();
export const useRentModal = createModal();
export const useSearchModal = createModal();
export const useBookingRequestModal = createModal();
