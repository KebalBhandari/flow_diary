import { useMutation } from "@tanstack/react-query";
import { updateUserProfile } from "../services/dataService";

export const useUpdateUser = () =>
  useMutation({
    mutationFn: ({ userId, updates }) => updateUserProfile(userId, updates),
  });
