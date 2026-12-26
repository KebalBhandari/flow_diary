import { useState, useEffect, useCallback } from "react";
import useAuthStore from "../store/authStore";
import {
    subscribeToUserCategories,
    addCategory as addCategoryService,
    updateCategory as updateCategoryService,
    deleteCategory as deleteCategoryService,
    buildCategoryTree,
    flattenCategoryTree,
} from "../services/categoryService";

export const useCustomCategories = () => {
    const user = useAuthStore((st) => st.user);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!user?.uid) {
            setLoading(false);
            return;
        }

        setLoading(true);
        const unsubscribe = subscribeToUserCategories(
            user.uid,
            (cats) => {
                setCategories(cats);
                setLoading(false);
            },
            (err) => {
                setError(err);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [user?.uid]);

    const addCategory = useCallback(
        async (categoryData) => {
            if (!user?.uid) return;
            return addCategoryService(user.uid, categoryData);
        },
        [user?.uid]
    );

    const updateCategory = useCallback(
        async (categoryId, updates) => {
            if (!user?.uid) return;
            return updateCategoryService(user.uid, categoryId, updates);
        },
        [user?.uid]
    );

    const deleteCategory = useCallback(
        async (categoryId) => {
            if (!user?.uid) return;
            return deleteCategoryService(user.uid, categoryId);
        },
        [user?.uid]
    );

    const allCategories = useCallback(
        (type = null) => {
            if (!type) return categories;
            return categories.filter((cat) => cat.type === type);
        },
        [categories]
    );

    const getCategoryTree = useCallback(
        (type = null) => {
            const cats = allCategories(type);
            return buildCategoryTree(cats);
        },
        [allCategories]
    );

    const getFlatCategories = useCallback(
        (type = null) => {
            const tree = getCategoryTree(type);
            return flattenCategoryTree(tree);
        },
        [getCategoryTree]
    );

    const getCategoryById = useCallback(
        (categoryId) => {
            return categories.find((cat) => cat.id === categoryId);
        },
        [categories]
    );

    return {
        categories,
        allCategories,
        getCategoryTree,
        getFlatCategories,
        getCategoryById,
        loading,
        error,
        addCategory,
        updateCategory,
        deleteCategory,
    };
};

export default useCustomCategories;
