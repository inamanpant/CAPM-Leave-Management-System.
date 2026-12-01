import cds from "@sap/cds";

const { SELECT } = cds.ql;

async function validateLeaveType(tx, leaveTypeCode) {

    if (!leaveTypeCode || !leaveTypeCode.trim()) {
        throw Object.assign(
            new Error("Leave type is required."),
            { statusCode: 400 }
        );
    }

    const leaveType = await tx.run(
        SELECT.one.from("hr.LeaveTypes")
            .where({
                code: leaveTypeCode.trim().toUpperCase(),
                isActive: true
            })
    );

    if (!leaveType) {
        throw Object.assign(
            new Error("Invalid leave type."),
            { statusCode: 400 }
        );
    }

    return leaveType;
}

async function checkOverlappingLeave(
    tx,
    employeeID,
    startDate,
    endDate
) {

    const existing = await tx.run(
        SELECT.one.from("hr.LeaveRequests")
            .where({
                employee_ID: employeeID,
                status: { in: ["PENDING", "APPROVED"] },
                startDate: { "<=": endDate },
                endDate: { ">=": startDate }
            })
    );

    if (existing) {
        throw Object.assign(
            new Error("An overlapping leave request already exists."),
            { statusCode: 409 }
        );
    }
}

export {
    validateLeaveType,
    checkOverlappingLeave
};