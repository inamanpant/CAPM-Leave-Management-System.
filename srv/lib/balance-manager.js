import cds from "@sap/cds";

const { SELECT } = cds.ql;

async function checkLeaveBalance(
    tx,
    employeeID,
    leaveType,
    year,
    requestedDays
) {

    if (leaveType.code === "LWP") {
        return null;
    }

    const balance = await tx.run(
        SELECT.one.from("hr.LeaveBalances")
            .where({
                employee_ID: employeeID,
                leaveType_ID: leaveType.ID,
                year: year
            })
    );

    if (!balance) {
        throw Object.assign(
            new Error("Leave balance record not found."),
            { statusCode: 400 }
        );
    }

    const availableDays =
        balance.allocatedDays - balance.usedDays;

    if (requestedDays > availableDays) {
        throw Object.assign(
            new Error(
                `Insufficient leave balance. Available: ${availableDays} days.`
            ),
            { statusCode: 400 }
        );
    }

    return balance;
}

export {
    checkLeaveBalance
};