using { hr as db } from '../db/schema';

@path: 'employees'
service EmployeeService {

    @readonly
    entity Employees as projection on db.Employees;

    function validateEmployee(
        employeeCode : String
    ) returns Employees;

}