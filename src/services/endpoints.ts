export const API_ENDPOINTS = {
  auth: {
    register: '/auth/register',
    login: '/auth/login',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
    me: '/auth/me',
  },
  projects: {
    list: '/projects',
    detail: (projectId: string) => `/projects/${projectId}`,
    dashboard: (projectId: string) => `/projects/${projectId}/dashboard`,
    sections: (projectId: string) => `/projects/${projectId}/sections`,
    sectionReorder: (projectId: string) => `/projects/${projectId}/sections/reorder`,
    sectionOverview: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}/overview`,
    sectionTabs: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}/tabs`,
    sectionDetail: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}`,
    sectionArchive: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}/archive`,
    sectionComplete: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}/complete`,
    sectionReopen: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}/reopen`,
    sectionTasks: (projectId: string, sectionId: string) =>
      `/projects/${projectId}/sections/${sectionId}/tasks`,
    sectionTaskDetail: (projectId: string, sectionId: string, taskId: string) =>
      `/projects/${projectId}/sections/${sectionId}/tasks/${taskId}`,
    workLogs: (projectId: string) => `/projects/${projectId}/work-logs`,
    workLogDetail: (projectId: string, logId: string) => `/projects/${projectId}/work-logs/${logId}`,
    stoppages: (projectId: string) => `/projects/${projectId}/stoppages`,
    stoppageDetail: (projectId: string, stoppageId: string) =>
      `/projects/${projectId}/stoppages/${stoppageId}`,
    workers: (projectId: string) => `/projects/${projectId}/workers`,
    workerHistory: (projectId: string, workerId: string) =>
      `/projects/${projectId}/workers/${workerId}/history`,
    attendance: (projectId: string) => `/projects/${projectId}/attendance`,
    overrideWage: (projectId: string, attendanceId: string) =>
      `/projects/${projectId}/attendance/${attendanceId}/override-wage`,
    materials: (projectId: string) => `/projects/${projectId}/materials`,
    materialDetail: (projectId: string, materialId: string) =>
      `/projects/${projectId}/materials/${materialId}`,
    suppliers: (projectId: string) => `/projects/${projectId}/suppliers`,
    supplierHistory: (projectId: string, supplierId: string) =>
      `/projects/${projectId}/suppliers/${supplierId}/history`,
    financeOverview: (projectId: string) => `/projects/${projectId}/finance/overview`,
    purchases: (projectId: string) => `/projects/${projectId}/purchases`,
    expenses: (projectId: string) => `/projects/${projectId}/expenses`,
    payments: (projectId: string) => `/projects/${projectId}/payments`,
    transactions: (projectId: string) => `/projects/${projectId}/transactions`,
    transactionAdjustment: (projectId: string) => `/projects/${projectId}/transactions/adjustment`,
    budgets: (projectId: string) => `/projects/${projectId}/budgets`,
    attachmentsUpload: (projectId: string) => `/projects/${projectId}/attachments/upload`,
    attachmentsPresign: (projectId: string) => `/projects/${projectId}/attachments/presign`,
    attachmentsList: (projectId: string) => `/projects/${projectId}/attachments`,
    attachmentSignedUrl: (projectId: string, attachmentId: string) =>
      `/projects/${projectId}/attachments/${attachmentId}/signed-url`,
    documents: (projectId: string) => `/projects/${projectId}/documents`,
    insightsGrid: (projectId: string) => `/projects/${projectId}/insights/grid`,
    insightsTimeline: (projectId: string) => `/projects/${projectId}/insights/timeline`,
    insightsCalendar: (projectId: string) => `/projects/${projectId}/insights/calendar`,
    insightsCalendarDate: (projectId: string, date: string) =>
      `/projects/${projectId}/insights/calendar/${date}`,
    insightsAnalytics: (projectId: string) => `/projects/${projectId}/insights/analytics`,
    search: (projectId: string) => `/projects/${projectId}/search`,
    milestones: (projectId: string) => `/projects/${projectId}/milestones`,
    notifications: (projectId: string) => `/projects/${projectId}/notifications`,
    notificationRead: (projectId: string, notificationId: string) =>
      `/projects/${projectId}/notifications/${notificationId}/read`,
    report: (projectId: string, reportType: string) => `/projects/${projectId}/reports/${reportType}`,
    syncBatch: (projectId: string) => `/projects/${projectId}/sync/batch`,
  },
} as const;
