import cds from "@sap/cds";

import {
    getEmployeeByCode
} from "./lib/employee-utils.js";

import {
    getDashboardStats
} from "./lib/dashboard-utils.js";

const { SELECT } = cds.ql;

export default cds.service.impl(function () {

    // Get dashboard statistics

    this.on("getDashboard", async (req) => {

        const tx = cds.tx(req);

        const employee = await getEmployeeByCode(
            tx,
            req.data.employeeCode
        );

        return await getDashboardStats(
            tx,
            employee
        );

    });


    // Get employee's own leave requests

    this.on("getMyRequests", async (req) => {

        const tx = cds.tx(req);

        const employee = await getEmployeeByCode(
            tx,
            req.data.employeeCode
        );

        return await tx.run(
            SELECT.from("hr.LeaveRequests")
                .where({
                    employee_ID: employee.ID
                })
                .orderBy("createdAt desc")
        );

    });


    // Get incoming manager approvals

    this.on("getPendingApprovals", async (req) => {

        const tx = cds.tx(req);

        const employee = await getEmployeeByCode(
            tx,
            req.data.employeeCode
        );

        return await tx.run(
            SELECT.from("hr.LeaveRequests")
                .where({
                    manager_ID: employee.ID,
                    status: "PENDING"
                })
                .orderBy("createdAt desc")
        );

    });

});