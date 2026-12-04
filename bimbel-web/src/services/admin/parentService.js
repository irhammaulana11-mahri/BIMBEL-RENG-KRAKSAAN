import api from "../../api/axios";

export const getParents = (params = {}) => {
    const query = {
        keyword: params.keyword || "",
        status: params.status || "",
        children: params.children || "",
        page: params.page || 1,
        per_page: params.perPage || 10,
    };
    return api.get("/admin/parents", {params: query,});
  };

// Seluruh wali untuk dropdown pencarian; API membatasi 200 per halaman sehingga diambil bertahap
export const getAllParents = async () => {
    const rows = [];
    let page = 1;
    let lastPage = 1;
    do {
        const { data } = await getParents({ page, perPage: 200 });
        rows.push(...data.data);
        lastPage = data.meta.last_page;
        page += 1;
    } while (page <= lastPage);
    return rows;
};

export const getParent = (id) => api.get(`/admin/parents/${id}`);
export const updateParent = (id,data) => api.put(`/admin/parents/${id}`, data);
export const deleteParent = (id) => api.delete(`/admin/parents/${id}`);
