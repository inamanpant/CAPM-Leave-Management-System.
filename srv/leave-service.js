import cds from "@sap/cds";
import {
    processLeaveRequest
} from "./lib/approval-handler.js";
import {
    getEmployeeByCode,
    getAssignedManager
} from "./lib/employee-utils.js";

import {
    calculateLeaveDays
} from "./lib/leave-calculator.js";

import {
    validateLeaveType,
    checkOverlappingLeave
} from "./lib/leave-validator.js";

import {
    checkLeaveBalance
} from "./lib/balance-manager.js";

const { SELECT, INSERT } = cds.ql;

export default cds.service.impl(function () {

    this.on("approveLeave", async (req) => {

        const tx = cds.tx(req);

        const {
            requestID,
            managerCode,
            remark
        } = req.data;

        return await processLeaveRequest(
            tx,
            requestID,
            managerCode,
            remark,
            "APPROVED"
        );

    });
    this.on("rejectLeave", async (req) => {

        const tx = cds.tx(req);

        const {
            requestID,
            managerCode,
            remark
        } = req.data;

        return await processLeaveRequest(
            tx,
            requestID,
            managerCode,
            remark,
            "REJECTED"
        );

    });

    this.on("applyLeave", async (req) => {

        const tx = cds.tx(req);

        const {
            employeeCode,
            leaveTypeCode,
            startDate,
            endDate,
            reason
        } = req.data;

        // 1. Validate reason

        if (!reason || !reason.trim()) {
            return req.reject(400, "Leave reason is required.");
        }

        if (reason.trim().length > 500) {
            return req.reject(
                400,
                "Reason cannot exceed 500 characters."
            );
        }

        // 2. Validate employee

        const employee = await getEmployeeByCode(
            tx,
            employeeCode
        );

        // 3. Fetch assigned manager

        const manager = await getAssignedManager(
            tx,
            employee
        );

        if (manager.ID === employee.ID) {
            return req.reject(
                400,
                "Self-approval is not allowed."
            );
        }

        // 4. Validate leave type

        const leaveType = await validateLeaveType(
            tx,
            leaveTypeCode
        );

        // 5. Calculate leave duration

        const totalDays = calculateLeaveDays(
            startDate,
            endDate
        );

        const year = Number(startDate.slice(0, 4));

        if (year !== Number(endDate.slice(0, 4))) {
            return req.reject(
                400,
                "Cross-year leave requests are not supported."
            );
        }

        // 6. Check overlapping requests

        await checkOverlappingLeave(
            tx,
            employee.ID,
            startDate,
            endDate
        );

        // 7. Check leave balance

        await checkLeaveBalance(
            tx,
            employee.ID,
            leaveType,
            year,
            totalDays
        );

        // 8. Create leave request

        const requestID = cds.utils.uuid();

        await tx.run(
            INSERT.into("hr.LeaveRequests").entries({

                ID: requestID,
                employee_ID: employee.ID,
                manager_ID: manager.ID,
                leaveType_ID: leaveType.ID,

                startDate: startDate,
                endDate: endDate,
                totalDays: totalDays,

                reason: reason.trim(),
                status: "PENDING"

            })
        );

        // 9. Return created request

        return await tx.run(
            SELECT.one.from("hr.LeaveRequests")
                .where({ ID: requestID })
        );

    });

});