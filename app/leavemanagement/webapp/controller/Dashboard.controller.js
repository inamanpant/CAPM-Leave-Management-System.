sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (
    Controller,
    JSONModel,
    MessageToast,
    MessageBox,
    Filter,
    FilterOperator
) {

    "use strict";

    return Controller.extend(
        "hr.leavemanagement.controller.Dashboard", {

        onInit: function () {

            const oStatsModel = new JSONModel(
                this._getInitialDashboardData()
            );

            this.getView().setModel(
                oStatsModel,
                "stats"
            );

        },

        _getInitialDashboardData: function () {

            return {
                employeeCode: "",
                employeeName: "",
                employeeID: "",
                employeeFound: false,

                availableBalance: 0,
                pendingRequests: 0,
                approvedRequests: 0,
                rejectedRequests: 0,
                pendingApprovals: 0,

                leaveBalances: [],
                myRequests: [],
                incomingRequests:[]
            };

        },
        _loadIncomingRequests: async function (sEmployeeID) {

            const aRequests = await this._readList(
                "/LeaveRequests",
                [

                    new Filter(
                        "manager_ID",
                        FilterOperator.EQ,
                        sEmployeeID
                    ),

                    new Filter(
                        "status",
                        FilterOperator.EQ,
                        "PENDING"
                    )

                ],
                {
                    $expand: "employee,leaveType",
                    $orderby: "createdAt desc"
                }
            );

            return aRequests.map(oRequest => ({
                ...oRequest,
                managerRemark: oRequest.managerRemark || ""
            }));

        },
        _readList: async function (
            sPath,
            aFilters = [],
            mParameters = {},
            iLimit = 100
        ) {

            const oModel = this.getView().getModel("dashboard");

            let oBinding;

            try {

                oBinding = oModel.bindList(
                    sPath,
                    undefined,
                    undefined,
                    aFilters,
                    {
                        ...mParameters,
                        $$groupId: "$direct"
                    }
                );

                const aContexts =
                    await oBinding.requestContexts(0, iLimit);

                return aContexts.map(
                    oContext => oContext.getObject()
                );

            } finally {

                if (oBinding) {
                    oBinding.destroy();
                }

            }

        },
        _loadLeaveBalances: async function (sEmployeeID) {

                const iYear = new Date().getFullYear();

                const aBalances = await this._readList(
                    "/LeaveBalances",
                    [
                        new Filter(
                            "employee_ID",
                            FilterOperator.EQ,
                            sEmployeeID
                        ),

                        new Filter(
                            "year",
                            FilterOperator.EQ,
                            iYear
                        )
                    ],
                    {
                        $expand: "leaveType"
                    }
                );

                return aBalances.map(oBalance => {

                    const iAllocated =
                        Number(oBalance.allocatedDays);

                    const iUsed =
                        Number(oBalance.usedDays);

                    return {
                        ...oBalance,

                        availableDays: iAllocated - iUsed,

                        utilization: iAllocated > 0
                            ? Math.min(
                                100,
                                Math.round((iUsed / iAllocated) * 100)
                            )
                            : 0
                    };

                });

            },
        formatStatus: function (sStatus) {

            switch (sStatus) {

                case "APPROVED":
                    return "Success";

                case "PENDING":
                    return "Warning";

                case "REJECTED":
                    return "Error";

                default:
                    return "None";

            }

        },
        _loadMyRequests: async function (sEmployeeID) {

            return await this._readList(
                "/LeaveRequests",
                [
                    new Filter(
                        "employee_ID",
                        FilterOperator.EQ,
                        sEmployeeID
                    )
                ],
                {
                    $expand: "leaveType,manager",
                    $orderby: "createdAt desc"
                }
            );

        },
        _getEmployeeID: async function (sEmployeeCode) {

            const aEmployees = await this._readList(
                "/Employees",
                [
                    new Filter(
                        "employeeCode",
                        FilterOperator.EQ,
                        sEmployeeCode
                    )
                ],
                {
                    $select: "ID,employeeCode"
                },
                1
            );

            if (aEmployees.length === 0) {

                throw new Error("Employee not found.");

            }

            return aEmployees[0].ID;

        },
        onEmployeeCodeChange: function (oEvent) {

            const sEmployeeCode =
                oEvent.getParameter("value");

            const oData =
                this._getInitialDashboardData();

            oData.employeeCode = sEmployeeCode;

            this.getView()
                .getModel("stats")
                .setData(oData);

        },

        onApproveLeave: function (oEvent) {

            const oContext = oEvent
                .getSource()
                .getBindingContext("stats");

            const oRequest = oContext.getObject();

            this._confirmLeaveDecision(
                oRequest,
                "APPROVED"
            );

        },

        onRejectLeave: function (oEvent) {

            const oContext = oEvent
                .getSource()
                .getBindingContext("stats");

            const oRequest = oContext.getObject();

            this._confirmLeaveDecision(
                oRequest,
                "REJECTED"
            );

        },
        _processLeaveDecision: async function (
            oRequest,
            sDecision
        ) {

            const oView = this.getView();

            const oStatsModel = oView.getModel("stats");

            // Default model points to LeaveService

            const oLeaveModel = oView.getModel();

            const sManagerCode =
                oStatsModel.getProperty("/employeeCode");

            const sRequestID = oRequest.ID;

            const sRemark =
                (oRequest.managerRemark || "").trim();

            if (oView.getBusy()) {
                return;
            }

            if (!sRequestID || !sManagerCode) {

                MessageBox.error(
                    "Request ID or manager code is missing."
                );

                return;

            }

            if (sRemark.length > 500) {

                MessageBox.warning(
                    "Remark cannot exceed 500 characters."
                );

                return;

            }

            const sActionPath = sDecision === "APPROVED"
                ? "/approveLeave(...)"
                : "/rejectLeave(...)";

            oView.setBusy(true);

            let oActionBinding;

            try {

                oActionBinding =
                    oLeaveModel.bindContext(sActionPath);

                oActionBinding.setParameter(
                    "requestID",
                    sRequestID
                );

                oActionBinding.setParameter(
                    "managerCode",
                    sManagerCode
                );

                oActionBinding.setParameter(
                    "remark",
                    sRemark
                );

                await oActionBinding.invoke("$direct");

            } catch (oError) {

                console.error(
                    "Leave decision failed:",
                    oError
                );

                MessageBox.error(
                    oError.message ||
                    "Unable to process leave request."
                );

                return;

            } finally {

                if (oActionBinding) {
                    oActionBinding.destroy();
                }

                oView.setBusy(false);

            }

            MessageToast.show(
                sDecision === "APPROVED"
                    ? "Leave approved successfully."
                    : "Leave rejected successfully."
            );

            // Reload statistics and all dashboard tables

            await this.onSearchEmployee();

        },
        _confirmLeaveDecision: function (oRequest, sDecision) {

            const oController = this;

            const sAction = sDecision === "APPROVED"
                ? "approve"
                : "reject";

            const sEmployeeName =
                oRequest.employee.firstName + " " +
                (oRequest.employee.lastName || "");

            console.log("Controller:", oController);

            console.log(
                "Process function:",
                typeof oController._processLeaveDecision
            );

            MessageBox.confirm(

                "Are you sure you want to " +
                sAction +
                " the leave request submitted by " +
                sEmployeeName + "?",

                {
                    title: sDecision === "APPROVED"
                        ? "Approve Leave"
                        : "Reject Leave",

                    actions: [
                        MessageBox.Action.OK,
                        MessageBox.Action.CANCEL
                    ],

                    emphasizedAction: MessageBox.Action.OK,

                    onClose: function (sSelectedAction) {

                        if (sSelectedAction === MessageBox.Action.OK) {

                            oController._processLeaveDecision(
                                oRequest,
                                sDecision
                            );

                        }

                    }
                }
            );

        },
        onSearchEmployee: async function () {

            const oView = this.getView();

            const oStatsModel =
                oView.getModel("stats");

            const oDashboardModel =
                oView.getModel("dashboard");

            const sEmployeeCode = oView
                .byId("dashboardEmployeeCode")
                .getValue()
                .trim()
                .toUpperCase();

            if (!sEmployeeCode) {

                MessageToast.show(
                    "Please enter an employee code."
                );

                return;
            }

            const oInitialData =
                this._getInitialDashboardData();

            oInitialData.employeeCode =
                sEmployeeCode;

            oStatsModel.setData(oInitialData);

            oView.setBusy(true);

            let oBinding;

            try {

                // Bind DashboardService function

                oBinding =
                    oDashboardModel.bindContext(
                        "/getDashboard(...)"
                    );

                // Pass employee code

                oBinding.setParameter(
                    "employeeCode",
                    sEmployeeCode
                );

                // Execute OData function

                await oBinding.invoke("$direct");

                // Retrieve response

                const oDashboardData =
                    oBinding
                        .getBoundContext()
                        .getObject();
                const sEmployeeID =
                    await this._getEmployeeID(sEmployeeCode);

                const [
                    aLeaveBalances,
                    aMyRequests,
                    aIncomingRequests
                ] = await Promise.all([

                    this._loadLeaveBalances(sEmployeeID),

                    this._loadMyRequests(sEmployeeID),

                    this._loadIncomingRequests(sEmployeeID)

                ]);
                console.log(
                    "Dashboard response:",
                    oDashboardData
                );

                // Update dashboard JSON model

                oStatsModel.setData({

                    employeeCode: oDashboardData.employeeCode,

                    employeeName: oDashboardData.employeeName,

                    employeeID: sEmployeeID,

                    employeeFound: true,

                    availableBalance: oDashboardData.availableBalance,

                    pendingRequests: oDashboardData.pendingRequests,

                    approvedRequests: oDashboardData.approvedRequests,

                    rejectedRequests: oDashboardData.rejectedRequests,

                    pendingApprovals: oDashboardData.pendingApprovals,

                    leaveBalances: aLeaveBalances,

                    myRequests: aMyRequests,

                    incomingRequests: aIncomingRequests

                });

                MessageToast.show(
                    "Dashboard loaded successfully."
                );

            } catch (oError) {

                console.error(
                    "Dashboard retrieval failed:",
                    oError
                );

                oStatsModel.setProperty(
                    "/employeeFound",
                    false
                );

                MessageBox.error(
                    oError.message ||
                    "Unable to load employee dashboard."
                );

            } finally {

                if (oBinding) {
                    oBinding.destroy();
                }

                oView.setBusy(false);

            }

        }

    });

});