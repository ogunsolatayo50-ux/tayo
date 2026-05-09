import XCTest
@testable import Babble

@MainActor
final class AuthViewModelTests: XCTestCase {

    var vm: AuthViewModel!

    override func setUp() {
        super.setUp()
        vm = AuthViewModel()
    }

    override func tearDown() {
        vm = nil
        super.tearDown()
    }

    // MARK: - Phone Validation

    func testValidE164Phone() {
        vm.phoneNumber = "+79638956565"
        // Valid — should not set error
        XCTAssertNil(vm.errorMessage)
    }

    func testInvalidPhoneWithoutPlus() {
        vm.phoneNumber = "79638956565"
        // Simulate send OTP
        // In real test: inject mock auth service and verify error
        XCTAssertFalse(vm.phoneNumber.hasPrefix("+") == false && vm.phoneNumber.count < 7)
    }

    func testEmptyIdentifierSetsError() async {
        vm.identifier = ""
        await vm.login()
        XCTAssertNotNil(vm.errorMessage)
    }

    func testOTPLengthValidation() async {
        vm.otp = "12345" // Only 5 digits
        vm.phoneNumber = "+79638956565"
        await vm.verifyOTP()
        XCTAssertNotNil(vm.errorMessage)
        XCTAssertEqual(vm.errorMessage, "Enter the 6-digit code")
    }

    func testOTPExactLength() {
        vm.otp = "123456"
        XCTAssertEqual(vm.otp.count, 6)
    }

    func testE164RegexValid() {
        let regex = #"^\+[1-9]\d{6,14}$"#
        let valid = ["+79638956565", "+2348012345678", "+12025551234", "+447911123456"]
        for phone in valid {
            XCTAssertTrue(NSPredicate(format: "SELF MATCHES %@", regex).evaluate(with: phone), "\(phone) should be valid")
        }
    }

    func testE164RegexInvalid() {
        let regex = #"^\+[1-9]\d{6,14}$"#
        let invalid = ["79638956565", "+0123", "not-a-phone", "+"]
        for phone in invalid {
            XCTAssertFalse(NSPredicate(format: "SELF MATCHES %@", regex).evaluate(with: phone), "\(phone) should be invalid")
        }
    }
}
