import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import useAuthStore from "../store/authStore";
import {
    getTemplates,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    incrementTemplateUsage,
} from "../services/templateService";

export const useTemplates = () => {
    const user = useAuthStore((st) => st.user);
    const [refreshKey, setRefreshKey] = useState(0);

    const {
        data: templates = [],
        isLoading: loading,
        error,
        refetch,
    } = useQuery({
        queryKey: ["templates", user?.uid],
        queryFn: () => getTemplates(user?.uid),
        enabled: !!user?.uid,
    });

    const createTemplate = useCallback(
        async (templateData) => {
            if (!user?.uid) return;
            return addTemplate(user.uid, templateData);
        },
        [user?.uid]
    );

    const editTemplate = useCallback(async (templateId, updates) => {
        if (!user?.uid) return;
        return updateTemplate(user.uid, templateId, updates);
    }, [user?.uid]);

    const removeTemplate = useCallback(async (templateId) => {
        if (!user?.uid) return;
        return deleteTemplate(user.uid, templateId);
    }, [user?.uid]);

    const useTemplate = useCallback(async (templateId) => {
        if (!user?.uid) return;
        await incrementTemplateUsage(user.uid, templateId);
        return templates.find((t) => t.id === templateId);
    }, [templates, user?.uid]);

    const getTemplatesByType = useCallback(
        (type) => {
            return templates.filter((t) => t.type === type);
        },
        [templates]
    );

    return {
        templates,
        loading,
        error,
        createTemplate,
        editTemplate,
        removeTemplate,
        useTemplate,
        getTemplatesByType,
        refetch,
    };
};
