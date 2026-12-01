import cds from "@sap/cds";

const { SELECT } = cds.ql;

export async function getDashboardStats(tx, employee) {

    const currentYear = new Date().getFullYear();

    // 1. Fetch current-year leave balances

    const balances = await tx.run(
        SELECT.from("hr.LeaveBalances")
            .where({
                employee_ID: employee.ID,
                year: currentYear
            })
    );

    // 2. Calculate total available balance

    const availableBalance = balances.reduce(
        (total, balance) =>
            total + balance.allocatedDays - balance.usedDays,
        0
    );

    // 3. Fetch employee's own leave requests

    const requests = await tx.run(
        SELECT.from("hr.LeaveRequests")
            .where({
                employee_ID: employee.ID
            })
    );

    // 4. Calculate request statistics

    const pendingRequests = requests.filter(
        request => request.status === "PENDING"
    ).length;

    const approvedRequests = requests.filter(
        request => request.status === "APPROVED"
    ).length;

    const rejectedRequests = requests.filter(
        request => request.status === "REJECTED"
    ).length;

    // 5. Fetch incoming manager approvals

    const approvals = await tx.run(
        SELECT.from("hr.LeaveRequests")
            .where({
                manager_ID: employee.ID,
                status: "PENDING"
            })
    );

    // 6. Return consolidated dashboard statistics

    return {
        employeeCode: employee.employeeCode,

        employeeName: [
            employee.firstName,
            employee.lastName
        ].filter(Boolean).join(" "),

        availableBalance,
        pendingRequests,
        approvedRequests,
        rejectedRequests,

        pendingApprovals: approvals.length
    };
}