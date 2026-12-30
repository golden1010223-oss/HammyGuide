//! Small dependency-free core shared by the browser and the layout API.
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { loop {} }

// Row of the YXZ rotation matrix projected on an oriented bounding box.
#[no_mangle]
pub extern "C" fn extent(x:f64,y:f64,z:f64,w:f64,h:f64,d:f64)->f64 {
    x.abs()*w+y.abs()*h+z.abs()*d
}
#[no_mangle]
pub extern "C" fn inside(value:f64,width:f64,limit:f64)->f64 {
    if width >= limit {return limit*0.5}
    value.max(width*0.5).min(limit-width*0.5)
}
#[no_mangle]
pub extern "C" fn fits(value:f64,width:f64,limit:f64)->bool {
    value-width*0.5>= -0.00001 && value+width*0.5<=limit+0.00001
}
// Responses are game cues only. More confident animals tolerate more attention.
#[no_mangle]
pub extern "C" fn feeling(touches:u32,bold:u32,trust:u32,pleasant:u32)->u32 {
    if touches>=3+bold/60 {3}
    else if touches>=2 || touches>0 && trust+bold/3<32 {2}
    else if pleasant>0 || touches>0 {1} else {0}
}
#[no_mangle]
pub extern "C" fn overdue(now:f64,done:f64,period:f64)->bool {
    done<=0.0 || now-done>=period
}
