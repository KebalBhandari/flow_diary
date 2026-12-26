import { Modal } from "react-native";
import useAuthStore from "../store/authStore";

// A native modal draws above the lock screen, so every modal in the app uses this one instead:
// it steps aside while the app is locked and comes back, as it was, after unlocking.
// overLock: for the lock screen's own dialogs.
export const AppModal = ({ visible = true, overLock = false, animationType, ...props }) => {
  const locked = useAuthStore((st) => !!st.user && st.isLocked);
  const blocked = locked && !overLock;
  return <Modal {...props} visible={visible && !blocked} animationType={blocked ? "none" : animationType} />;
};

export default AppModal;
