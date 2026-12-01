sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast,
    MessageBox
) {
    "use strict";

    return Controller.extend(
        "hr.leavemanagement.controller.ApplyLeave", {

        onInit: function () {

            const oFormModel = new JSONModel(
                this._getInitialFormData()
            );

            this.getView().setModel(
                oFormModel,
                "form"
            );

        },

        _getInitialFormData: function () {
            
            return {
                availableDays: null,
                dateValid: false,
                employeeCode: "",
                employeeID: "",
                employeeName: "",
                department: "",
                designation: "",
                managerName: "",
                managerID: "",
                employeeValidated: false,

                leaveTypeCode: "",
                availableBalance: "Select a leave type",

                startDate: "",
                endDate: "",
                totalDays: 0,
                reason: ""

            };

        },

        onEmployeeCodeChange: function (oEvent) {

            const sCode = oEvent.getParameter("value");

            const oData = this._getInitialFormData();

            oData.employeeCode = sCode;

            this.getView()
                .getModel("form")
                .setData(oData);

        },

        onValidateEmployee: async function () {

    const oView = this.getView();
    const oFormModel = oView.getModel("form");
    const oEmployeeModel = oView.getModel("employee");

    const sEmployeeCode = oView
        .byId("employeeCodeInput")
        .getValue()
        .trim()
        .toUpperCase();

    if (!sEmployeeCode) {
        MessageToast.show("Please enter an employee code.");
        return;
    }

    // Clear previously validated employee details
    const oInitialData = this._getInitialFormData();
    oInitialData.employeeCode = sEmployeeCode;
    oFormModel.setData(oInitialData);

    oView.setBusy(true);

    let oEmployeeBinding;
    let oManagerBinding;

    try {

        // Call EmployeeService function
        oEmployeeBinding = oEmployeeModel.bindContext(
            "/validateEmployee(...)"
        );

        oEmployeeBinding.setParameter(
            "employeeCode",
            sEmployeeCode
        );

        await oEmployeeBinding.invoke("$direct");

        const oEmployee = oEmployeeBinding
            .getBoundContext()
            .getObject();

        // Check whether a reporting manager exists
        if (!oEmployee.manager_ID) {
            MessageBox.warning(
                "No reporting manager is assigned to this employee."
            );
            return;
        }

        // Retrieve reporting manager details
        oManagerBinding = oEmployeeModel.bindContext(
            `/Employees(${oEmployee.manager_ID})`
        );

        const oManager = await oManagerBinding
            .getBoundContext()
            .requestObject();

        if (!oManager.isActive) {
            MessageBox.warning(
                "The assigned reporting manager is inactive."
            );
            return;
        }

        // Populate the form model
        oFormModel.setProperty(
            "/employeeID",
            oEmployee.ID
        );

        oFormModel.setProperty(
            "/employeeName",
            `${oEmployee.firstName} ${oEmployee.lastName || ""}`.trim()
        );

        oFormModel.setProperty(
            "/department",
            oEmployee.department
        );

        oFormModel.setProperty(
            "/designation",
            oEmployee.designation
        );

        oFormModel.setProperty(
            "/managerID",
            oManager.ID
        );

        oFormModel.setProperty(
            "/managerName",
            `${oManager.firstName} ${oManager.lastName || ""}`.trim()
        );

        oFormModel.setProperty(
            "/employeeValidated",
            true
        );

        MessageToast.show(
            "Employee validated successfully."
        );

    } catch (oError) {

        console.error("Employee validation failed:", oError);

        oFormModel.setProperty(
            "/employeeValidated",
            false
        );

        MessageBox.error(
            oError.message || "Employee validation failed."
        );

    } finally {

        if (oEmployeeBinding) {
            oEmployeeBinding.destroy();
        }

        if (oManagerBinding) {
            oManagerBinding.destroy();
        }

        oView.setBusy(false);

    }

},
        _fetchLeaveBalance: async function () {

            const oView = this.getView();

            const oFormModel = oView.getModel("form");
            oFormModel.setProperty("/availableDays", null);
            const oDashboardModel = oView.getModel("dashboard");

            const sEmployeeID = oFormModel.getProperty("/employeeID");

            const sLeaveTypeCode = oFormModel.getProperty("/leaveTypeCode");

            const sStartDate = oFormModel.getProperty("/startDate");

            const iYear = sStartDate
                ? Number(sStartDate.substring(0, 4))
                : new Date().getFullYear();

            if (!sEmployeeID || !sLeaveTypeCode) {

                oFormModel.setProperty(
                    "/availableBalance",
                    "Select a leave type"
                );

                return;
            }

            // Leave without pay does not require a paid leave balance

            if (sLeaveTypeCode === "LWP") {

                oFormModel.setProperty(
                    "/availableBalance",
                    "Not applicable"
                );

                return;
            }

            oFormModel.setProperty(
                "/availableBalance",
                "Loading..."
            );

            let oBinding;

            try {

                const aFilters = [

                    new Filter(
                        "employee_ID",
                        FilterOperator.EQ,
                        sEmployeeID
                    ),

                    new Filter(
                        "leaveType/code",
                        FilterOperator.EQ,
                        sLeaveTypeCode
                    ),

                    new Filter(
                        "year",
                        FilterOperator.EQ,
                        iYear
                    )

                ];

                oBinding = oDashboardModel.bindList(
                    "/LeaveBalances",
                    undefined,
                    undefined,
                    aFilters,
                    {
                        $$groupId: "$direct"
                    }
                );

                const aContexts = await oBinding.requestContexts(0, 1);

                // Ignore outdated responses if the selection changed

                if (
                    oFormModel.getProperty("/employeeID") !== sEmployeeID ||
                    oFormModel.getProperty("/leaveTypeCode") !== sLeaveTypeCode ||
                    oFormModel.getProperty("/startDate") !== sStartDate
                ) {
                    return;
                }

                if (aContexts.length === 0) {

                    oFormModel.setProperty(
                        "/availableBalance",
                        "No balance allocated"
                    );

                    return;
                }

                const oBalance = aContexts[0].getObject();

                const iAvailableDays =
                    Number(oBalance.allocatedDays) -
                    Number(oBalance.usedDays);

                oFormModel.setProperty(
                    "/availableDays",
                    iAvailableDays
                );

                oFormModel.setProperty(
                    "/availableBalance",
                    iAvailableDays + " days"
                );
            } catch (oError) {

                console.error("Leave balance retrieval failed:", oError);

                oFormModel.setProperty(
                    "/availableBalance",
                    "Unable to fetch balance"
                );

                MessageToast.show("Failed to retrieve leave balance.");

            } finally {

                if (oBinding) {
                    oBinding.destroy();
                }

            }

        },
        _validateLeaveBalance: function () {

            const oView = this.getView();
            const oFormModel = oView.getModel("form");
            const oEndPicker = oView.byId("endDate");

            const sLeaveType =
                oFormModel.getProperty("/leaveTypeCode");

            const iAvailableDays =
                oFormModel.getProperty("/availableDays");

            const iTotalDays =
                oFormModel.getProperty("/totalDays");

            console.log("Balance validation:", {
                leaveType: sLeaveType,
                availableDays: iAvailableDays,
                requestedDays: iTotalDays,
                dateValid: oFormModel.getProperty("/dateValid")
            });

            if (!oFormModel.getProperty("/dateValid") || !sLeaveType) {
                return false;
            }

            oEndPicker.setValueState("None");

            if (sLeaveType === "LWP") {
                return true;
            }

            if (
                iAvailableDays === null ||
                iAvailableDays === undefined ||
                !Number.isFinite(Number(iAvailableDays))
            ) {
                MessageToast.show("Leave balance is unavailable.");
                return false;
            }

            if (Number(iTotalDays) > Number(iAvailableDays)) {

                const sMessage =
                    "Insufficient leave balance. Requested: " +
                    iTotalDays + " days. Available: " +
                    iAvailableDays + " days.";

                oEndPicker.setValueState("Error");
                oEndPicker.setValueStateText(sMessage);

                MessageToast.show(sMessage);

                return false;
            }

            return true;

        },

        onLeaveTypeChange: async function (oEvent) {

        const oFormModel = this.getView().getModel("form");

        const sLeaveTypeCode = oEvent.getSource().getSelectedKey();

        oFormModel.setProperty("/leaveTypeCode", sLeaveTypeCode);

        await this._fetchLeaveBalance();
        this._validateLeaveBalance();

    },

        onDateChange: async function () {

            const oView = this.getView();

            const oFormModel = oView.getModel("form");

            const oStartPicker = oView.byId("startDate");
            const oEndPicker = oView.byId("endDate");

            const sStartDate = oStartPicker.getValue();
            const sEndDate = oEndPicker.getValue();

            oFormModel.setProperty("/startDate", sStartDate);
            oFormModel.setProperty("/endDate", sEndDate);
            oFormModel.setProperty("/totalDays", 0);
            oFormModel.setProperty("/dateValid", false);

            oStartPicker.setValueState("None");
            oEndPicker.setValueState("None");

            // Refresh balance according to selected year

            await this._fetchLeaveBalance();

            // Both dates are required

            if (!sStartDate || !sEndDate) {
                return;
            }

            const oStartDate = new Date(sStartDate);
            const oEndDate = new Date(sEndDate);

            // Validate date format

            if (
                isNaN(oStartDate.getTime()) ||
                isNaN(oEndDate.getTime()) ||
                !oStartPicker.getDateValue() ||
                !oEndPicker.getDateValue()
            ) {

                MessageToast.show("Please enter valid dates.");

                return;
            }

            // End date cannot precede start date

            if (oEndDate < oStartDate) {

                oEndPicker.setValueState("Error");

                oEndPicker.setValueStateText(
                    "End date cannot precede start date."
                );

                return;
            }

            // Cross-year leave is not supported

            if (
                oStartDate.getUTCFullYear() !==
                oEndDate.getUTCFullYear()
            ) {

                oEndPicker.setValueState("Error");

                oEndPicker.setValueStateText(
                    "Cross-year leave is not supported."
                );

                return;
            }

            // Calculate inclusive calendar days

            const iTotalDays = Math.floor(
                (oEndDate.getTime() - oStartDate.getTime())
                / (1000 * 60 * 60 * 24)
            ) + 1;

            oFormModel.setProperty("/totalDays", iTotalDays);

            oFormModel.setProperty("/dateValid", true);

            this._validateLeaveBalance();

        },

        onSubmitLeave: async function () {

            const oView = this.getView();
            const oFormModel = oView.getModel("form");
            const oModel = oView.getModel();

            if (oView.getBusy()) {
                return;
            }

            const oData = oFormModel.getData();

            // Employee validation

            if (!oData.employeeValidated) {
                MessageBox.warning("Please validate the employee first.");
                return;
            }

            // Leave type validation

            if (!oData.leaveTypeCode) {
                MessageBox.warning("Please select a leave type.");
                return;
            }

            // Date validation

            if (!oData.startDate || !oData.endDate || !oData.dateValid) {
                MessageBox.warning("Please select a valid date range.");
                return;
            }

            // Balance validation

            if (!this._validateLeaveBalance()) {
                return;
            }

            // Reason validation

            if (!oData.reason || !oData.reason.trim()) {
                MessageBox.warning("Please enter a reason for leave.");
                return;
            }

            if (oData.reason.trim().length > 500) {
                MessageBox.warning("Reason cannot exceed 500 characters.");
                return;
            }

            oView.setBusy(true);

            let oActionBinding;

            try {

                // Bind the CAP action

                oActionBinding = oModel.bindContext(
                    "/applyLeave(...)"
                );

                // Set action parameters

                oActionBinding.setParameter(
                    "employeeCode",
                    oData.employeeCode
                );

                oActionBinding.setParameter(
                    "leaveTypeCode",
                    oData.leaveTypeCode
                );

                oActionBinding.setParameter(
                    "startDate",
                    oData.startDate
                );

                oActionBinding.setParameter(
                    "endDate",
                    oData.endDate
                );

                oActionBinding.setParameter(
                    "reason",
                    oData.reason.trim()
                );

                // Execute OData action

                await oActionBinding.invoke("$direct");

                // Retrieve backend response

                const oResponse =
                    oActionBinding.getBoundContext().getObject();

                console.log("Leave submitted:", oResponse);

                MessageBox.success(
                    "Your leave request has been submitted successfully." +
                    "\n\nReporting Manager: " + oData.managerName +
                    "\nRequested Days: " + oResponse.totalDays +
                    "\nStatus: " + oResponse.status,
                    {
                        title: "Leave Request Submitted"
                    }
                );

                // Reset leave details but retain employee information

                oFormModel.setProperty("/leaveTypeCode", "");
                oFormModel.setProperty("/startDate", "");
                oFormModel.setProperty("/endDate", "");
                oFormModel.setProperty("/reason", "");
                oFormModel.setProperty("/totalDays", 0);
                oFormModel.setProperty("/dateValid", false);
                oFormModel.setProperty("/availableDays", null);

                oFormModel.setProperty(
                    "/availableBalance",
                    "Select a leave type"
                );

                oView.byId("startDate").setValueState("None");
                oView.byId("endDate").setValueState("None");

            } catch (oError) {

                console.error("Leave submission failed:", oError);

                MessageBox.error(
                    oError.message || "Unable to submit leave request."
                );

            } finally {

                if (oActionBinding) {
                    oActionBinding.destroy();
                }

                oView.setBusy(false);

            }

        },
        onReset: function () {

            this.getView()
                .getModel("form")
                .setData(this._getInitialFormData());

        }

    });

});