import cds from "@sap/cds";

import { getEmployeeByCode } from "./employee-utils.js";
import { checkLeaveBalance } from "./balance-manager.js";

const { SELECT, UPDATE } = cds.ql;

export async function processLeaveRequest(
    tx,
    requestID,
    managerCode,
    remark,
    decision
) {

    // 1. Validate input

    if (!requestID) {
        throw Object.assign(
            new Error("Leave request ID is required."),
            { statusCode: 400 }
        );
    }

    if (!["APPROVED", "REJECTED"].includes(decision)) {
        throw Object.assign(
            new Error("Invalid decision."),
            { statusCode: 400 }
        );
    }

    if (remark && remark.length > 500) {
        throw Object.assign(
            new Error("Remark cannot exceed 500 characters."),
            { statusCode: 400 }
        );
    }

    // 2. Validate manager

    const manager = await getEmployeeByCode(
        tx,
        managerCode
    );

    // 3. Retrieve leave request

    const leaveRequest = await tx.run(
        SELECT.one.from("hr.LeaveRequests")
            .where({ ID: requestID })
    );

    if (!leaveRequest) {
        throw Object.assign(
            new Error("Leave request not found."),
            { statusCode: 404 }
        );
    }

    // 4. Verify assigned manager

    if (leaveRequest.manager_ID !== manager.ID) {
        throw Object.assign(
            new Error("You are not the assigned manager."),
            { statusCode: 403 }
        );
    }

    // 5. Verify request status

    if (leaveRequest.status !== "PENDING") {
        throw Object.assign(
            new Error("Leave request has already been processed."),
            { statusCode: 409 }
        );
    }

    // 6. Conditionally update request status

    const updatedRequests = await tx.run(
        UPDATE("hr.LeaveRequests")
            .set({
                status: decision,
                managerRemark: remark?.trim() || null,
                actionDate: new Date().toISOString()
            })
            .where({
                ID: requestID,
                manager_ID: manager.ID,
                status: "PENDING"
            })
    );

    if (updatedRequests !== 1) {
        throw Object.assign(
            new Error("Leave request has already been processed."),
            { statusCode: 409 }
        );
    }

    // 7. Deduct balance only on approval

    if (decision === "APPROVED") {

        const leaveType = await tx.run(
            SELECT.one.from("hr.LeaveTypes")
                .where({
                    ID: leaveRequest.leaveType_ID
                })
        );

        if (!leaveType) {
            throw Object.assign(
                new Error("Leave type not found."),
                { statusCode: 404 }
            );
        }

        const year = Number(
            leaveRequest.startDate.slice(0, 4)
        );

        const balance = await checkLeaveBalance(
            tx,
            leaveRequest.employee_ID,
            leaveType,
            year,
            leaveRequest.totalDays
        );

        // LWP returns null and requires no deduction

        if (balance) {

            const updatedBalances = await tx.run(
                UPDATE("hr.LeaveBalances")
                    .set({
                        usedDays:
                            balance.usedDays +
                            leaveRequest.totalDays
                    })
                    .where({
                        ID: balance.ID,
                        usedDays: balance.usedDays,
                        allocatedDays: balance.allocatedDays
                    })
            );

            if (updatedBalances !== 1) {
                throw Object.assign(
                    new Error(
                        "Leave balance changed. Please retry."
                    ),
                    { statusCode: 409 }
                );
            }
        }
    }

    // 8. Return updated leave request

    return await tx.run(
        SELECT.one.from("hr.LeaveRequests")
            .where({ ID: requestID })
    );
}