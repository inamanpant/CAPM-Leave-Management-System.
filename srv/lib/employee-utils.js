import cds from "@sap/cds";

const { SELECT } = cds.ql;

async function getEmployeeByCode(tx, employeeCode) {

    if (!employeeCode || !employeeCode.trim()) {
        throw Object.assign(
            new Error("Employee code is required."),
            { statusCode: 400 }
        );
    }

    const code = employeeCode.trim().toUpperCase();

    const employee = await tx.run(
        SELECT.one.from("hr.Employees")
            .where({
                employeeCode: code,
                isActive: true
            })
    );

    if (!employee) {
        throw Object.assign(
            new Error("Employee not found or inactive."),
            { statusCode: 404 }
        );
    }

    return employee;
}

async function getAssignedManager(tx, employee) {

    if (!employee.manager_ID) {
        throw Object.assign(
            new Error("No manager assigned to this employee."),
            { statusCode: 400 }
        );
    }

    const manager = await tx.run(
        SELECT.one.from("hr.Employees")
            .where({
                ID: employee.manager_ID,
                isActive: true
            })
    );

    if (!manager) {
        throw Object.assign(
            new Error("Assigned manager is invalid or inactive."),
            { statusCode: 400 }
        );
    }

    return manager;
}

export {
    getEmployeeByCode,
    getAssignedManager
};